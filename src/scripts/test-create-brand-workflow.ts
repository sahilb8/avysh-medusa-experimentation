import { ExecArgs } from "@medusajs/framework/types"
import { createBrandWorkflow } from "../workflows/brand/create-brand"

export default async function testCreateBrandWorkflow({ container }: ExecArgs) {
  console.log("Starting Brand Workflow Test...")

  const { result } = await createBrandWorkflow(container)
    .run({
      input: {
        name: "Test Brand",
      },
    })

  console.log("Workflow Result:", JSON.stringify(result, null, 2))
  console.log("Workflow Test Successful!")
}
