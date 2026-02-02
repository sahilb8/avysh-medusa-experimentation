import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { processOnSelectWorkflow } from "../../../workflows/ondc/process-on-select"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    const { context, message } = req.body as any

    console.log("[ONDC Endpoint] Received /on_select callback")

    // 1. Extract Cart ID from the transaction_id (we stored it as "txn_cartID")
    const transactionId = context?.transaction_id || ""
    const cartId = transactionId.replace("txn_", "")

    if (!cartId) {
      console.error("No Cart ID found in transaction_id")
      return res.status(400).json({ error: "Invalid transaction context" })
    }

    // 2. Run the workflow to update the cart
    await processOnSelectWorkflow(req.scope).run({
      input: {
        cartId,
        quote: message?.order?.quote || {},
      },
    })

    // 3. Return ACK to the "Network"
    res.json({
      message: {
        ack: { status: "ACK" }
      }
    })

  } catch (error) {
    console.error("Error processing on_select:", error)
    res.status(500).json({ error: error.message })
  }
}