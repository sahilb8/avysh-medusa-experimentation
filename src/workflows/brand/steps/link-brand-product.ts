import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { BRAND_MODULE } from "../../../modules/brand"

export const linkBrandToProductStep = createStep(
  "link-brand-to-product",
  async (input: { brand_id: string; product_id: string }, { container }) => {
    const remoteLink = container.resolve(ContainerRegistrationKeys.REMOTE_LINK)

    const link = await remoteLink.create({
      [BRAND_MODULE]: {
        brand_id: input.brand_id,
      },
      [Modules.PRODUCT]: {
        product_id: input.product_id,
      },
    })

    return new StepResponse(link, {
      brand_id: input.brand_id,
      product_id: input.product_id,
    })
  },
  async (input, { container }) => {
    if (!input || !input.brand_id || !input.product_id) {
        return
    }
    const remoteLink = container.resolve(ContainerRegistrationKeys.REMOTE_LINK)

    await remoteLink.dismiss({
      [BRAND_MODULE]: {
        brand_id: input.brand_id,
      },
      [Modules.PRODUCT]: {
        product_id: input.product_id,
      },
    })
  }
)
