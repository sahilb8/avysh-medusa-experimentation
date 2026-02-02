import { MedusaService } from "@medusajs/utils"
import { OndcProvider } from "./models/ondc-provider"

class OndcModuleService extends MedusaService({
  OndcProvider,
}) {}

export default OndcModuleService