import { createStep, StepResponse } from "@medusajs/workflows-sdk"

export const ondcConfirmRequestStep = createStep(
  "ondc-confirm-request",
  async ({ cartId, payment }: { cartId: string; payment: any }, { container }) => {
    console.log(`Sending ONDC Confirm for Cart ${cartId}...`)
    // In real life, axios.post() here.
    return new StepResponse({ ack: "ACK" })
  }
)