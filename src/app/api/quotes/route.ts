import { quoteRequestSchema } from "@/contracts/api";
import { readJson, route } from "@/server/http/route";
import { quote } from "@/server/orders/quote";

export const POST = route("quotes.create", async (request) => {
  const { items } = await readJson(request, quoteRequestSchema);
  return Response.json(quote(items));
});
