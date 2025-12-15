import { ExecArgs } from "@medusajs/framework/types"
import { BRAND_MODULE } from "../modules/brand"
import BrandModuleService from "../modules/brand/service"

export default async function verifyBrandModule({ container }: ExecArgs) {
  const brandModuleService: BrandModuleService = container.resolve(BRAND_MODULE)

  console.log("Successfully resolved Brand Module Service")

  const brands = await brandModuleService.listBrands()
  
  console.log(`Successfully listed brands: ${brands.length}`)
  console.log("Verification Successful!")
}
