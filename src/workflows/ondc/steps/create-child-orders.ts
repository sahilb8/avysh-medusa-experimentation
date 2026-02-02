import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

export const createChildOrdersStep = createStep(
  "create-child-orders",
  async ({ cartId }: { cartId: string }, { container }) => {
    const remoteQuery = container.resolve(ContainerRegistrationKeys.REMOTE_QUERY)
    const orderModule = container.resolve(Modules.ORDER)

    // 1. QUERY (Updated with 'fields' array)
    const query = {
      cart: {
        __args: { id: cartId },
        // IMPORTANT: We use 'fields' to ensure these simple values are returned
        fields: ["id", "email", "currency_code", "region_id"],
        shipping_address: {
          fields: ["first_name", "last_name", "address_1", "city", "postal_code", "country_code"]
        },
        items: {
          fields: ["id", "unit_price", "quantity", "variant_id", "title"],
          variant: {
            product: {
              ondc_provider: {
                fields: ["id"] 
              }
            }
          }
        }
      }
    }

    // 2. PARSE RESULT
    const result = await remoteQuery(query as any)
    const carts = Array.isArray(result) ? result : (result.cart || [])
    const cart = carts[0]

    // Safety Check
    if (!cart || !cart.items) {
      throw new Error(`Cart ${cartId} not found or has no items.`)
    }

    // DEBUG: Ensure currency exists
    if (!cart.currency_code) {
      console.warn(`[Confirm] Warning: Cart ${cartId} has no currency_code. Defaulting to 'inr'.`)
    }

    console.log(`[Confirm] Splitting ${cart.items.length} items for Cart ${cartId}`)

    // 3. GROUP ITEMS BY PROVIDER
    const itemsByProvider = cart.items.reduce((acc: any, item: any) => {
      const providerId = item.variant?.product?.ondc_provider?.id || "default"
      if (!acc[providerId]) acc[providerId] = []
      acc[providerId].push(item)
      return acc
    }, {})

    // 4. CREATE CHILD ORDERS
    const createdOrders:any = []

    for (const [providerId, items] of Object.entries(itemsByProvider)) {
      const itemsList = items as any[]
      
      const shippingAddress = cart.shipping_address?.address_1 ? cart.shipping_address : {
        first_name: "Guest",
        last_name: "Buyer",
        address_1: "123 Tech St",
        city: "Bangalore",
        country_code: "in",
        postal_code: "560001"
      }

      const orderData = {
        region_id: cart.region_id,
        // Fallback to "inr" if null, to prevent crash
        currency_code: cart.currency_code || "inr", 
        email: cart.email || "guest@example.com",
        items: itemsList.map(item => ({
          variant_id: item.variant_id,
          quantity: item.quantity,
          unit_price: item.unit_price,
          title: item.title,
        })),
        shipping_address: shippingAddress, 
        billing_address: shippingAddress,
        metadata: {
          ondc_provider_id: providerId,
          parent_cart_id: cartId
        }
      }

      try {
        const order = await orderModule.createOrders(orderData)
        createdOrders.push(order)
        console.log(`[Confirm] Created Order ${order.id} for Provider ${providerId}`)
      } catch (err) {
        console.error(`[Confirm] Failed to create order for ${providerId}:`, err.message)
      }
    }

    return new StepResponse(createdOrders)
  }
)