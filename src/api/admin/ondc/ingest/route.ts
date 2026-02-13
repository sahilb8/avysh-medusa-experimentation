import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ondcIngestWorkflow } from "../../../../workflows/ondc/ingest-ondc"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    const { result } = await ondcIngestWorkflow(req.scope).run({
      input: req.body as any
    })
    res.json(result)
  } catch (error) {
    console.error("Ingestion Error:", error)
    res.status(500).json({ error: error.message })
  }
}