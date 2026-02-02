import { createStep, StepResponse } from "@medusajs/workflows-sdk"

export const completeCartStep = createStep(
  "complete-cart",
  async ({ cartId }: { cartId: string }, { container }) => {
    const cartService = container.resolve("cart")
    // Technically we don't delete it, just mark complete, 
    // but for this MVP we leave it so you can debug.
    return new StepResponse({ id: cartId })
  }
)