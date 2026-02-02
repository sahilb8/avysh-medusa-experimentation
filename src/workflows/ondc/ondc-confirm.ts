import { createWorkflow, WorkflowResponse } from "@medusajs/workflows-sdk"
import { authorizePaymentStep } from "./steps/authorize-payment"
import { ondcConfirmRequestStep } from "./steps/ondc-confirm-request"
import { createChildOrdersStep } from "./steps/create-child-orders"
import { completeCartStep } from "./steps/complete-cart"

export const ondcConfirmWorkflow = createWorkflow(
  "ondc-confirm",
  (input: { cartId: string; paymentData: any }) => {
    // Step 1: Authorize Payment (e.g., via Razorpay)
    // If anything fails after this, the compensation function voids the payment.
    const payment = authorizePaymentStep(input)

    // Step 2: Fire ONDC /confirm and wait for /on_confirm
    // We pass the payment info so the SNP knows money is ready.
    const ondcStatus = ondcConfirmRequestStep({ 
      cartId: input.cartId, 
      payment 
    })

    // Step 3: Order Splitting
    // Once /on_confirm hits our webhook, we split the cart.
    const orders = createChildOrdersStep({ cartId: input.cartId })

    // Step 4: Cleanup
    completeCartStep({ cartId: input.cartId })

    return new WorkflowResponse({ orders })
  }
)