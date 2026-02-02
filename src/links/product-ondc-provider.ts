import OndcModule from "../modules/ondc"
import ProductModule from "@medusajs/product"
import { defineLink } from "@medusajs/utils"

export default defineLink(
  ProductModule.linkable.product,
  {
    linkable: OndcModule.linkable.ondcProvider,
    deleteCascade: false, // Don't delete the seller if the product is deleted
  }
)