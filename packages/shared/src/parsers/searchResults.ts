import { z } from "zod";
import type { Product } from "../domain/Product";
import { ApiChangedError } from "../errors/ApiChangedError";
import { CatalogResponseSchema, OffersDataSchema, productsFrom } from "./catalogResponse";

const SearchReplySchema = z.object({
  primaryProducts: z.object({ response: CatalogResponseSchema }),
  offersData: OffersDataSchema,
});

/** Parses the reply to the site's own `pgmsearch` request. A failed search counts as a changed site. */
export function searchResults(raw: unknown): Product[] {
  const reply = SearchReplySchema.safeParse(raw);
  if (!reply.success) throw new ApiChangedError("search");
  return productsFrom(reply.data.primaryProducts.response, reply.data.offersData);
}
