import { z } from "zod"

export type PostAdminCreateBrandType = z.infer<typeof PostAdminCreateBrand>
export const PostAdminCreateBrand = z.object({
  name: z.string(),
})
