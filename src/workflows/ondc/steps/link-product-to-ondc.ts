import { createStep, StepResponse } from "@medusajs/workflows-sdk"
import { ContainerRegistrationKeys, Modules } from "@medusajs/utils"
import { ONDC_MODULE } from "../../../modules/ondc"

export const linkProductToOndcStep = createStep(
  "link-product-to-ondc",
  async ({ productId, ondcProviderId }: { productId: string, ondcProviderId: string }, { container }) => {
    const remoteLink = container.resolve(ContainerRegistrationKeys.REMOTE_LINK)

    await remoteLink.create({
      [Modules.PRODUCT]: {
        product_id: productId,
      },
      [ONDC_MODULE]: {
        ondc_provider_id: ondcProviderId,
      },
    })

    return new StepResponse(null, { productId, ondcProviderId })
  },
  async (input: { productId: string; ondcProviderId: string } | undefined, { container }) => {
    if (!input) {
      return
    }
    const { productId, ondcProviderId } = input
    // Compensation Logic: If the workflow fails later, remove the link
    const remoteLink = container.resolve(ContainerRegistrationKeys.REMOTE_LINK)
    await remoteLink.dismiss({
      [Modules.PRODUCT]: {
        product_id: productId,
      },
      [ONDC_MODULE]: {
        ondc_provider_id: ondcProviderId,
      },
    })
  }
)