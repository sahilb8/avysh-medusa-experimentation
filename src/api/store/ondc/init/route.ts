import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ondcInitWorkflow } from "../../../../workflows/ondc/ondc-init"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const { cartId, address } = req.body as any

  const { result } = await ondcInitWorkflow(req.scope).run({
    input: { cartId, address }
  })

  res.json(result)
}