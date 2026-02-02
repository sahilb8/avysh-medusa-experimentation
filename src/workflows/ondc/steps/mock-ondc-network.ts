import { createStep, StepResponse } from "@medusajs/workflows-sdk"
import axios from "axios"

export const mockOndcNetworkStep = createStep(
  "mock-ondc-network",
  async ({ cartId }: { cartId: string }, { container }) => {
    // 1. Simulate the ONDC "ACK"
    console.log(`[ONDC Mock] Received /select for Cart: ${cartId}. Sending ACK...`)

    // 2. Simulate the Async Callback (/on_select)
    // We use setTimeout to mimic the network delay of a real SNP
    setTimeout(async () => {
      try {
        console.log(`[ONDC Mock] 2s passed. Sending /on_select callback for Cart: ${cartId}`)
        
        // We call our own local endpoint
        await axios.post(`http://localhost:9000/ondc/on-select`, {
          context: { 
            action: "on_select", 
            transaction_id: `txn_${cartId}` 
          },
          message: {
            order: {
              quote: {
                price: { value: "1500", currency: "INR" },
                breakup: [
                  { title: "Base Price", price: { value: "1400" } },
                  { title: "Tax", price: { value: "100" } }
                ]
              }
            }
          }
        })
      } catch (error) {
        console.error("[ONDC Mock] Callback failed:", error.message)
      }
    }, 2000)

    return new StepResponse({ status: "ACK" })
  }
)