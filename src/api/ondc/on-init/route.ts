import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const { context, message } = req.body as any
  const cartId = context.transaction_id.replace("txn_", "")
  
  const cartModuleService = req.scope.resolve("cart")

  // Update cart with the final quote including delivery
  await cartModuleService.updateCarts(cartId, {
    metadata: {
      ondc_final_quote: message.order.quote,
      on_init_received: true
    }
  })

  res.status(200).json({ message: { ack: { status: "ACK" } } })
}