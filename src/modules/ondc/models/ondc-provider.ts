import { model } from "@medusajs/utils"

export const OndcProvider = model.define("ondc_provider", {
  id: model.id().primaryKey(),
  name: model.text(),
  bpp_id: model.text().searchable(), // ONDC Provider ID
  bpp_uri: model.text(),            // ONDC Provider URI
  is_active: model.boolean().default(true),
})