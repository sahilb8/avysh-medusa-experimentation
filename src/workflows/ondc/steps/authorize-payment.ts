import { createStep, StepResponse } from "@medusajs/workflows-sdk"

export const authorizePaymentStep = createStep(
  "authorize-payment",
  async ({ cartId }: { cartId: string }, { container }) => {
    console.log("Mock Payment Authorized", cartId)
    return new StepResponse({ status: "captured" })
  }
)