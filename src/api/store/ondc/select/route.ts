import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ondcSelectWorkflow } from "../../../../workflows/ondc/ondc-select"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  // We get the cart_id from the query string as per your example
  const cartId = req.query.cart_id as string

  if (!cartId) {
    return res.status(400).json({ message: "cart_id is required" })
  }

  // Execute the workflow we built in the previous step
  const { result } = await ondcSelectWorkflow(req.scope).run({
    input: { cartId }
  })

  // This returns the "ACK" immediately to the frontend
  res.json(result)
}