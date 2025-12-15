import { ExecArgs } from "@medusajs/framework/types"
import { BRAND_MODULE } from "../modules/brand"
import BrandModuleService from "../modules/brand/service"
import { createBrandWorkflow } from "../workflows/brand/create-brand"

export default async function testProductCreationWithBrand({ container }: ExecArgs) {
  console.log("Starting Product Creation with Brand Test...")

  // 1. Create a Brand
  const { result: brand } = await createBrandWorkflow(container)
    .run({
      input: {
        name: "Linked Brand",
      },
    })
  
  console.log(`Created Brand: ${brand.id}`)

  // 2. Create a Product using the Main Product Workflow directly?
  // Or simulate API call / use Medusa Service?
  // The hook consumes user input `additional_data` which is usually passed via workflow input.
  // When using `createProductsWorkflow` directly, we pass `additional_data`.

  const { createProductsWorkflow } = await import("@medusajs/medusa/core-flows")
  
  const { result: products } = await createProductsWorkflow(container)
    .run({
      input: {
        products: [
            {
                title: "Branded Product",
                options: [{ title: "Default Option", values: ["Default"] }],
                variants: [{ title: "Default Variant", prices: [{ amount: 1000, currency_code: "usd" }] }]
            }
        ],
        additional_data: {
            brand_id: brand.id
        }
      }
    })

    const product = products[0]
    console.log(`Created Product: ${product.id}`)

    // 3. Verify Link
    const remoteLink = container.resolve("remoteLink")
    const query = container.resolve("query")

    // Use query to check link
    const { data: [linkedProduct] } = await query.graph({
        entity: "product",
        fields: ["id", "brand.*"],
        filters: {
            id: product.id
        }
    })

    if (linkedProduct.brand && linkedProduct.brand.id === brand.id) {
        console.log("SUCCESS: Product is linked to Brand!")
    } else {
        console.error("FAILURE: Product is NOT linked to Brand.", linkedProduct)
    }
}
