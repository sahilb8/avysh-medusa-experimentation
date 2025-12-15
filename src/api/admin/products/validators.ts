import { z } from "zod"

export const PostAdminCreateProductBrand = z.object({
  brand_id: z.string().optional(),
})
