import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  // RESOLVE SERVICES
  const remoteQuery = req.scope.resolve(ContainerRegistrationKeys.REMOTE_QUERY)
  const stockLocModule = req.scope.resolve(Modules.STOCK_LOCATION)
  const inventoryModule = req.scope.resolve(Modules.INVENTORY)
  const pricingModule = req.scope.resolve(Modules.PRICING)

  const { regionName } = req.body as any

  const targetCity = regionName.trim().toLowerCase()

  // --- STEP 1: FIND LOCATIONS ---
  const delhiLocations = await stockLocModule.listStockLocations({ 
    name: { $ilike: `%${targetCity}%` } 
  })

  const locationIds = delhiLocations.map((l: any) => l.id)

  if (locationIds.length === 0) {
    return res.json({ city: targetCity, message: "No locations found", products: [] })
  }

  // --- STEP 2: FIND INVENTORY LEVELS ---
  const stockLevels = await inventoryModule.listInventoryLevels({ 
    location_id: locationIds,
    stocked_quantity: { $gt: 0 } 
  })

  console.log(`Found ${JSON.stringify(stockLevels)} stock levels in ${targetCity}`)

  // Get unique Inventory Item IDs present in Delhi
  const inventoryItemIds = [...new Set(stockLevels.map((l: any) => l.inventory_item_id))]

  console.log(`Unique Inventory Item IDs in ${targetCity}: ${JSON.stringify(inventoryItemIds)}`)

  if (inventoryItemIds.length === 0) {
    return res.json({ city: targetCity, count: 0, products: [] })
  }

  // --- STEP 3a: BRIDGE (Inventory -> Variant) ---
  // We query the LINK TABLE directly. It's the most reliable way to jump modules.
  const linkQuery = {
    product_variant_inventory_item: {
      __args: { 
        filters: { 
          inventory_item_id: inventoryItemIds 
        } 
      },
      fields: ["variant_id", "inventory_item_id"]
    }
  }

  const links = await remoteQuery(linkQuery as any)
  console.log(`Found ${JSON.stringify(links)} links between Inventory Items and Product Variants`)
  const variantIds = links.map((l: any) => l.variant_id)

  if (variantIds.length === 0) {
    return res.json({ city: targetCity, count: 0, products: [] })
  }

  // --- STEP 3b: HYDRATE PRODUCTS ---
  // Now we just fetch the specific variants we found.
  const productQuery = {
    product_variant: {
      __args: { 
        filters: { 
          id: variantIds // FIX: Filter by ID inside __args
        } 
      },
      fields: ["id", "title", "sku", "product_id"],
      product: {
        fields: ["id", "title", "thumbnail", "handle"]
      },
      price_set: {
        fields: ["id"]
      }
    }
  }

  const product_variants = await remoteQuery(productQuery as any)

// --- STEP 4: FETCH PRICES (Fixed: In-Memory Filter) ---

  // A. Define the titles we want (e.g. "PL_loc_123")
  const targetTitles = locationIds.map((id: string) => `PL_${id}`)

  // B. Fetch ALL active price lists
  // This avoids the 'title' type error because 'status' is a valid filter.
  const allActiveLists = await pricingModule.listPriceLists({ 
    status: ["active"]
  })

  // C. Filter them in JavaScript to find our Delhi lists
  const priceLists = allActiveLists.filter(pl => targetTitles.includes(pl.title ?? ''))
  const priceListIds = priceLists.map(pl => pl.id)

  console.log("Found Price Lists for Delhi:", priceListIds)

  // D. Collect Price Set IDs from the products we found
  const priceSetIds = product_variants.map((v: any) => v.price_set?.id).filter(Boolean)

  // E. Fetch the actual prices
  let prices: any[] = []

  // Only query if we have both Lists and Products to match
  if (priceListIds.length > 0 && priceSetIds.length > 0) {
    prices = await pricingModule.listPrices({
      price_list_id: priceListIds,
      price_set_id: priceSetIds
    })
  }

  console.log(`Found ${prices.length} matching prices.`)

  // --- STEP 5: MAPPING ---
  const results = product_variants.map((variant: any) => {
    // 1. Availability Logic
    const linkedItem = links.find((l: any) => l.variant_id === variant.id)
    const invItemId = linkedItem?.inventory_item_id

    // B. Find which Locations have this item
    // We filter stock levels for this item
    const relevantLevels = stockLevels.filter((level: any) => 
        level.inventory_item_id === invItemId
    )

    // C. Map Location IDs to Names (Provider Names)
    const providers = relevantLevels.map((level: any) => {
        const loc = delhiLocations.find((l: any) => l.id === level.location_id)
        return {
            name: loc?.name || "Unknown Provider", // e.g. "Electronics World - Delhi"
            location_id: loc?.id
        }
    })
    
    let availabilityCount = 0
    if (invItemId) {
      availabilityCount = stockLevels.filter((level: any) => 
          level.inventory_item_id === invItemId
      ).length
    }

    // 2. Price Logic
    const pSetId = variant.price_set?.id
    
    // Find a price that belongs to this variant's Price Set
    // AND belongs to one of the Delhi Price Lists
    const matchPrice = prices.find(p => p.price_set_id === pSetId)

    return {
      product: variant.product,
      variant: {
        id: variant.id,
        sku: variant.sku,
        title: variant.title,
        price: matchPrice ? {
            amount: matchPrice.amount,
            currency: matchPrice.currency_code,
            formatted: matchPrice.amount
        } : null
      },
      availability: {
          count: providers.length,
          providers: providers // <--- New Field
      }
    }
  })

  res.json({
    city: targetCity,
    count: results.length,
    products: results
  })
}