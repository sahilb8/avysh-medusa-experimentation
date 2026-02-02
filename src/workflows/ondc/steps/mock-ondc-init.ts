import { createStep, StepResponse } from "@medusajs/workflows-sdk"
import axios from "axios"

export const mockOndcInitStep = createStep(
  "mock-ondc-init",
  async ({ cartId, address }: any) => {
    console.log(`[ONDC Mock] Initializing order for Cart: ${cartId}`)

    setTimeout(async () => {
      // Simulate /on_init callback
      await axios.post(`http://localhost:9000/ondc/on-init`, {
        context: { action: "on_init", transaction_id: `txn_${cartId}` },
        message: {
          order: {
            provider: { id: "mock-seller-1" },
            items: [], // Simplified for mock
            quote: {
              price: { value: "1650", currency: "INR" }, // Total increased by shipping
              breakup: [
                { title: "Items", price: { value: "1500" } },
                { title: "Delivery Fee", price: { value: "150" } } // New data!
              ]
            },
            payment: { type: "ON-ORDER" }
          }
        }
      })
    }, 2000)

    return new StepResponse({ status: "ACK" })
  }
)