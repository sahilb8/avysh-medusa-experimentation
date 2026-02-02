import { defineMiddlewares, validateAndTransformBody } from "@medusajs/framework/http"
import { PostAdminCreateBrand } from "./admin/brands/validators"
// import { PostAdminCreateProductBrand } from "./admin/products/validators" 
// import { z } from "zod"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/admin/brands",
      method: "POST",
      middlewares: [
        validateAndTransformBody(PostAdminCreateBrand),
      ],
    },
    // COMMENT OUT THIS ENTIRE BLOCK
    /*
    {
      matcher: "/admin/products",
      method: "POST",
      middlewares: [
        validateAndTransformBody(
          z.object({
            additional_data: PostAdminCreateProductBrand.optional(),
          }).passthrough()
        ),
      ],
    },
    */
  ],
})