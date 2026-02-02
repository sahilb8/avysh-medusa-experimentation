import { createWorkflow, WorkflowResponse } from "@medusajs/workflows-sdk"
import { useRemoteQueryStep } from "@medusajs/medusa/core-flows"
import { mockOndcNetworkStep } from "./steps/mock-ondc-network"

export const ondcSelectWorkflow = createWorkflow(
  "ondc-select",
  (input: { cartId: string }) => {
    // 1. Trigger the simulated ONDC handshake
    const ondcResponse = mockOndcNetworkStep({ cartId: input.cartId })

    return new WorkflowResponse({
      ondc_status: ondcResponse.status
    })
  }
)