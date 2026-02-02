import { createWorkflow, WorkflowResponse } from "@medusajs/workflows-sdk"
import { linkProductToOndcStep } from "./steps/link-product-to-ondc"

interface EnrichProductInput {
  productId: string
  ondcProviderId: string
  // brandId: string // You can add your brand ID here later
}

export const enrichProductWorkflow = createWorkflow(
  "enrich-product",
  (input: EnrichProductInput) => {
    // Link to ONDC Provider
    linkProductToOndcStep({
      productId: input.productId,
      ondcProviderId: input.ondcProviderId
    })

    // You can add a linkProductToBrandStep() here as well!

    return new WorkflowResponse({
      success: true
    })
  }
)