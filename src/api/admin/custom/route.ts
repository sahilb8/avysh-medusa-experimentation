import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
) {
  console.log("Custom GET route accessed");
  console.log("Request params:", req);
  res.sendStatus(200);
}
