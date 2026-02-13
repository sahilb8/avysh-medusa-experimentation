import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { Modules, ContainerRegistrationKeys } from "@medusajs/framework/utils"

// --- TYPE DEFINITIONS ---
type OndcItem = { sku: string; title: string; price: number; qty: number; gst_percentage?: number }
type OndcLocation = { id: string; name: string; gps: string; items: OndcItem[] }
type OndcProvider = { id: string; name: string; locations: OndcLocation[] }
type IngestInput = { providers: OndcProvider[] }

// --- STEP 1: UPSERT LOCATIONS ---
const upsertLocationsStep = createStep("upsert-locations", async (input: IngestInput, { container }) => {
  const stockLocModule = container.resolve(Modules.STOCK_LOCATION)
  // FIX: Use plain object instead of Map for workflow serialization
  const locMap: Record<string, string> = {}

  for (const provider of input.providers) {
    for (const loc of provider.locations) {
      const [lat, long] = loc.gps.split(",").map(s => s.trim())
      
      const existing = await stockLocModule.listStockLocations({ name: loc.name })

      if (existing.length > 0) {
        locMap[loc.id] = existing[0].id
      } else {
        const newLoc = await stockLocModule.createStockLocations({
          name: loc.name,
          metadata: {
            ondc_location_id: loc.id,
            ondc_provider_id: provider.id,
            lat, long
          }
        })
        locMap[loc.id] = newLoc.id
      }
    }
  }
  return new StepResponse(locMap)
})

// --- STEP 2: UPSERT PRODUCTS (Double Self-Healing) ---
const upsertProductsStep = createStep("upsert-products", async (input: IngestInput, { container }) => {
  const productModule = container.resolve(Modules.PRODUCT)
  const pricingModule = container.resolve(Modules.PRICING)
  const inventoryModule = container.resolve(Modules.INVENTORY) // ADD THIS
  const remoteQuery = container.resolve(ContainerRegistrationKeys.REMOTE_QUERY)
  const remoteLink = container.resolve(ContainerRegistrationKeys.REMOTE_LINK)
  
  const variantMap: Record<string, string> = {}
  const invItemMap: Record<string, string> = {}
  const priceSetMap: Record<string, string> = {}

  const uniqueItems = new Map<string, OndcItem>()
  input.providers.forEach(p => p.locations.forEach(l => l.items.forEach(i => {
    if (!uniqueItems.has(i.sku)) uniqueItems.set(i.sku, i)
  })))

  for (const [sku, item] of uniqueItems) {
    // 1. Create/Find Product
    const existing = await productModule.listProductVariants({ sku: sku })
    let variantId = existing[0]?.id

    if (!existing.length) {
      const [newProd] = await productModule.createProducts([{
        title: item.title,
        status: "published", 
        options: [{ title: "Default", values: ["Standard"] }],
        variants: [{
          title: "Standard",
          sku: sku,
          manage_inventory: true, 
          options: { "Default": "Standard" }
        }]
      }])
      variantId = newProd.variants[0].id
    }
    variantMap[sku] = variantId

    // ------------------------------------------
    // 2. SELF-HEALING PRICE SET LINK
    // ------------------------------------------
    const priceLinkQuery = {
      product_variant_price_set: {
        __args: { filters: { variant_id: variantId } },
        fields: ["price_set_id"]
      }
    }
    let priceLinks = await remoteQuery(priceLinkQuery as any)
    console.log(`Price Set Link for SKU ${sku}:`, priceLinks)
    let priceSetId = priceLinks[0]?.price_set_id

    if (!priceSetId) {
      console.log(`[Ingest] Fixing Price Set for ${sku}...`)
      try {
        const [newPriceSet] = await pricingModule.createPriceSets([{  prices: [] }])
        console.log('newPriceSetnewPriceSet', newPriceSet)
        console.log('variantIdvariantId', variantId)
        await remoteLink.create([{
            [Modules.PRODUCT]: { variant_id: variantId },
            [Modules.PRICING]: { price_set_id: newPriceSet.id },
        }])
        priceSetId = newPriceSet.id
        console.log('priceSetIdpriceSetId', priceSetId)
      } catch (e) {
        // Link existed but was hidden; fetch again
        const retry = await remoteQuery(priceLinkQuery as any)
        priceSetId = retry.product_variant_price_set?.[0]?.price_set_id
      }
    }
    console.log(`Final Price Set ID for SKU ${sku}:`, priceSetId)
    if (priceSetId) priceSetMap[sku] = priceSetId

    // ------------------------------------------
    // 3. SELF-HEALING INVENTORY LINK (THE FIX)
    // ------------------------------------------
    const invLinkQuery = {
      product_variant_inventory_item: {
        __args: { filters: { variant_id: variantId } },
        fields: ["inventory_item_id"]
      }
    }
    let invLinks = await remoteQuery(invLinkQuery as any)
    let invItemId = invLinks.product_variant_inventory_item?.[0]?.inventory_item_id

    if (!invItemId) {
      console.log(`[Ingest] Fixing Inventory for ${sku}...`)
      
      // A. Check if Item exists by SKU (orphaned item)
      const existingItems = await inventoryModule.listInventoryItems({ sku: sku })
      
      if (existingItems.length > 0) {
        invItemId = existingItems[0].id
      } else {
        // B. Create new Inventory Item
        const newItem = await inventoryModule.createInventoryItems({
          sku: sku,
          requires_shipping: true
        })
        invItemId = newItem.id
      }

      // C. Force Link
      try {
        await remoteLink.create([{
            [Modules.PRODUCT]: { variant_id: variantId },
            [Modules.INVENTORY]: { inventory_item_id: invItemId },
        }])
        console.log(`[Ingest] Linked ${sku} to Inventory ${invItemId}`)
      } catch (e) {
         // Link existed; ignore
      }
    }

    if (invItemId) invItemMap[sku] = invItemId
  }

  return new StepResponse({ variantMap, invItemMap, priceSetMap })
})

// --- STEP 3: UPSERT PRICES (Fixed: Delete & Re-create Strategy) ---
const upsertPricesStep = createStep("upsert-prices", async ({ input, priceSetMap, locMap }: any, { container }) => {
  const pricingModule = container.resolve(Modules.PRICING)

  console.log('Starting Price Sync...')
  console.log('priceSetMap:', priceSetMap)
  console.log('locMap:', locMap)

  for (const provider of input.providers) {
    for (const loc of provider.locations) {
      const medusaLocId = locMap[loc.id]
      if (!medusaLocId) continue

      const listKey = `PL_${medusaLocId}`
      
      // 1. Prepare the Prices Array first
      const pricesToSync: any[] = []

      for (const item of loc.items) {
        const priceSetId = priceSetMap[item.sku]
        console.log(`Processing SKU: ${item.sku}, Price Set ID: ${priceSetId}`)
        if (priceSetId) {
          pricesToSync.push({
            currency_code: "inr",
            amount: item.price,
            price_set_id: priceSetId, // Link to the Product's Price Set
            min_quantity: 1,
            rules: {}
          })
        }
      }

      // 2. Find existing list
      const existingLists = await pricingModule.listPriceLists({ q: listKey })
      const existingList = existingLists.find(pl => pl.title === listKey)

      // 3. DELETE existing list if found (Wipe clean)
      // This avoids the complex update logic and ensures no stale prices remain.
      if (existingList) {
        await pricingModule.deletePriceLists([existingList.id])
      }

      console.log('pricesToSyncpricesToSync');
      console.log(pricesToSync);

      // 4. CREATE new list with fresh prices
      // The 'create' DTO allows passing 'prices', unlike the 'update' DTO.
      await pricingModule.createPriceLists([{
        title: listKey,
        description: `Rate card for ${provider.name} at ${loc.name}`,
        type: "override",
        status: "active",
        prices: pricesToSync 
      }])
    }
  }
  return new StepResponse("Prices Synced")
})

// --- STEP 4: UPDATE INVENTORY ---
const updateInventoryStep = createStep("update-inventory", async ({ input, locMap, invItemMap }: any, { container }) => {
  const inventoryModule = container.resolve(Modules.INVENTORY)

  console.log('Starting Inventory Sync...')
  console.log('invItemMap:', invItemMap)
  console.log('locMap:', locMap)

  for (const provider of input.providers) {
    for (const loc of provider.locations) {
      const locationId = locMap[loc.id]
      
      for (const item of loc.items) {
        const inventoryItemId = invItemMap[item.sku]

        if (locationId && inventoryItemId) {
          const [level] = await inventoryModule.listInventoryLevels({ 
            inventory_item_id: inventoryItemId, 
            location_id: locationId 
          })

          if (level) {
            // FIX: Array syntax + Include all keys
            await inventoryModule.updateInventoryLevels([{
                id: level.id,
                inventory_item_id: inventoryItemId,
                location_id: locationId,
                stocked_quantity: item.qty 
            }])
          } else {
            await inventoryModule.createInventoryLevels([{
              inventory_item_id: inventoryItemId,
              location_id: locationId,
              stocked_quantity: item.qty,
              incoming_quantity: 0
            }])
          }
        }
      }
    }
  }
  return new StepResponse("Inventory Synced")
})

// --- STEP 5: HANDLE GST SLABS (CORRECTED) ---
const linkTaxRateStep = createStep("link-tax-rates", async ({ input, variantMap }: any, { container }) => {
  const taxModule = container.resolve(Modules.TAX)
  // We hardcode 'in' because ONDC is India-specific. 
  // In a global app, you would derive this from the input or Region settings.
  const targetCountry = "in"

  // 1. Find the Tax Region for India
  // We search by country_code, NOT by ID.
  const taxRegions = await taxModule.listTaxRegions({ 
    country_code: targetCountry 
  })

  let taxRegion = taxRegions[0]

  // 2. Create it if it doesn't exist
  if (!taxRegion) {
    console.log(`[Ingest] Tax Region not found for '${targetCountry}'. Creating it...`)
    
    // FIX: Remove 'id'. Let Medusa generate it.
    // createTaxRegions returns the object directly or an array depending on input.
    // Based on your error, passing an object returns an object.
    taxRegion = await taxModule.createTaxRegions({
      country_code: targetCountry,
      // You can add a default rate here if you want
      // default_tax_rate: { name: "GST 18", rate: 18 } 
    })
  }

  // 3. Pre-fetch or Create Tax Rates (Using the REAL Tax Region ID)
  const slabMap: Record<number, string> = {}
  const slabs = [0, 5, 12, 18, 28]

  for (const slab of slabs) {
    // FIX: Use taxRegion.id (e.g., txreg_123), NOT the Region ID (reg_123)
    const [existingRate] = await taxModule.listTaxRates({ 
      tax_region_id: taxRegion.id, 
      rate: slab 
    })

    if (existingRate) {
      slabMap[slab] = existingRate.id
    } else {
      const newRate = await taxModule.createTaxRates({
        tax_region_id: taxRegion.id,
        name: `GST ${slab}%`,
        rate: slab,
        code: `GST-${slab}`
      })
      slabMap[slab] = newRate.id
    }
  }

  // 4. Link Products to Rates
  const itemTaxMap: Record<string, number> = {}
  if (input.providers) {
      input.providers.forEach((p: any) => p.locations.forEach((l: any) => l.items.forEach((i: any) => {
        itemTaxMap[i.sku] = i.gst_percentage || 18 
      })))
  }

  const productModule = container.resolve(Modules.PRODUCT)

  for (const sku of Object.keys(itemTaxMap)) {
    const gstRate = itemTaxMap[sku]
    const variantId = variantMap[sku]
    
    if (!variantId) continue

    const variant = await productModule.retrieveProductVariant(variantId, { relations: ["product"] })
    const productId = variant.product_id

    const taxRateId = slabMap[gstRate]

    if (taxRateId && productId) {
      const [existingRule] = await taxModule.listTaxRateRules({ 
          tax_rate_id: taxRateId, 
          reference_id: productId 
      })
      
      if (!existingRule) {
          await taxModule.createTaxRateRules({
            tax_rate_id: taxRateId,
            reference: "product",
            reference_id: productId
          })
      }
    }
  }

  return new StepResponse("Tax Rules Updated")
})

// --- MAIN EXPORT ---
export const ondcIngestWorkflow = createWorkflow("ondc-ingest", (input: IngestInput) => {
  const locMap = upsertLocationsStep(input)
  const { variantMap, invItemMap, priceSetMap } = upsertProductsStep(input)
  
  upsertPricesStep({ input, priceSetMap, locMap })
  updateInventoryStep({ input, locMap, invItemMap })
  linkTaxRateStep({ input, variantMap })

  return new WorkflowResponse({ status: "Ingestion Complete" })
})