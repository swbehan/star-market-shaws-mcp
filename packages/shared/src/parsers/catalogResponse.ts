import { z } from "zod";
import type { Product } from "../domain/Product";
import { couponIdsOn } from "./couponsFromOffersData";
import { ProductDocSchema, productFromDoc } from "./productFromDoc";

/** The `{ numFound, docs }` block both search and catalog replies use. */
export const CatalogResponseSchema = z.object({
  numFound: z.union([z.number(), z.string()]).transform(Number),
  docs: z.array(ProductDocSchema).optional(),
});

export const OffersDataSchema = z
  .object({
    upcs: z.record(
      z.string(),
      z.object({ offers: z.record(z.string(), z.unknown()).optional().nullable() }),
    ),
  })
  .optional()
  .nullable();

type OffersData = z.infer<typeof OffersDataSchema>;

function couponIdsFor(upc: string | number, offers: OffersData): string[] {
  return couponIdsOn(offers?.upcs[String(upc)]?.offers);
}

export function productsFrom(
  response: z.infer<typeof CatalogResponseSchema>,
  offers: OffersData,
): Product[] {
  return (response.docs ?? []).map((doc) => productFromDoc(doc, couponIdsFor(doc.upc, offers)));
}
