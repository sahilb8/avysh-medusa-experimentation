import OndcModuleService from "./service"
import { Module } from "@medusajs/utils"

export const ONDC_MODULE = "ondcModuleService"

export default Module(ONDC_MODULE, {
  service: OndcModuleService,
})