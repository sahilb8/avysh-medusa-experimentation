import { createWorkflow, WorkflowResponse } from "@medusajs/workflows-sdk"
import { mockOndcInitStep } from "./steps/mock-ondc-init"

export const ondcInitWorkflow = createWorkflow(
  "ondc-init",
  (input: { cartId: string; address: any }) => {
    // Trigger the mock network call
    const ondcResponse = mockOndcInitStep({ 
      cartId: input.cartId, 
      address: input.address 
    })

    return new WorkflowResponse({
      ondc_status: ondcResponse.status
    })
  }
)