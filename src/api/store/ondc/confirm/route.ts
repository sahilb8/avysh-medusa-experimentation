import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ondcConfirmWorkflow } from "../../../../workflows/ondc/ondc-confirm"
import { z } from "zod"

// Validate input
const schema = z.object({
  cartId: z.string(),
  paymentData: z.object({
    provider_id: z.string(), // e.g., "manual" or "razorpay"
    amount: z.number().optional(),
    data: z.record(z.any()).optional(),
  }).optional(),
})

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    const { cartId, paymentData } = schema.parse(req.body)

    // Run the workflow
    const { result } = await ondcConfirmWorkflow(req.scope).run({
      input: {
        cartId,
        paymentData: paymentData || { provider_id: "manual" }, // Default mock
      },
    })

    // Return the created orders
    res.json({
      success: true,
      orders: result.orders,
      message: "Order confirmed and split successfully",
    })
  } catch (error) {
    res.status(400).json({
      message: "Confirm failed",
      error: error.message,
      details: error,
    })
  }
}