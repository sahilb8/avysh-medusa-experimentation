import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { Modules } from "@medusajs/framework/utils"

// Step to update the Cart's metadata with the ONDC Quote
const updateCartWithQuoteStep = createStep(
  "update-cart-quote",
  async ({ cartId, quote }: { cartId: string, quote: any }, { container }) => {
    const cartModule = container.resolve(Modules.CART)

    // Update the cart to mark the handshake as complete
    await cartModule.updateCarts(cartId, {
      metadata: {
        on_select_received: true,
        ondc_quote: quote // Store the full quote for debugging
      }
    })

    return new StepResponse({ success: true })
  }
)

export const processOnSelectWorkflow = createWorkflow(
  "process-on-select",
  (input: { cartId: string, quote: any }) => {
    updateCartWithQuoteStep(input)
    return new WorkflowResponse({ message: "Quote Processed" })
  }
)