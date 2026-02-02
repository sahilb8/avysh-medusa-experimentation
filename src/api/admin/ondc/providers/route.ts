import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ONDC_MODULE } from "../../../../modules/ondc"
import OndcModuleService from "../../../../modules/ondc/service"

// POST /admin/ondc/providers
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  // 1. Resolve the custom module service
  const ondcModuleService: OndcModuleService = req.scope.resolve(ONDC_MODULE)

  // 2. Create the provider using the auto-generated MedusaService methods
  const provider = await ondcModuleService.createOndcProviders(req.body as any)

  res.status(200).json({ provider })
}

// GET /admin/ondc/providers
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const ondcModuleService: OndcModuleService = req.scope.resolve(ONDC_MODULE)

  // List all providers
  const [providers, count] = await ondcModuleService.listAndCountOndcProviders()

  res.status(200).json({ providers, count })
}