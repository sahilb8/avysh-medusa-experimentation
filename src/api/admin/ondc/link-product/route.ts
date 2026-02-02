import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { enrichProductWorkflow } from "../../../../workflows/ondc/enrich-product"
import { z } from "zod"

// Optional: Define a schema to validate the input
const schema = z.object({
  productId: z.string(),
  ondcProviderId: z.string(),
})

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  // 1. Validate the input
  const { productId, ondcProviderId } = schema.parse(req.body)

  // 2. Execute the workflow
  // We pass 'req.scope' so the workflow can access the database/container
  const { result } = await enrichProductWorkflow(req.scope).run({
    input: {
      productId,
      ondcProviderId,
    },
  })

  // 3. Return success
  res.json({ 
    success: true, 
    message: "Product linked to ONDC Provider successfully",
    result 
  })
}