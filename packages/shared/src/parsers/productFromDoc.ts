import { z } from "zod";
import type { Product } from "../domain/Product";

const numberish = z.union([z.number(), z.string()]).transform(Number);

/** The fields we read from a search or catalog "doc". Everything else is dropped. */
export const ProductDocSchema = z.object({
  pid: z.union([z.string(), z.number()]).optional(),
  id: z.union([z.string(), z.number()]).optional(),
  upc: z.union([z.string(), z.number()]),
  name: z.string(),
  price: numberish,
  basePrice: numberish.optional().nullable(),
  pricePer: numberish.optional().nullable(),
  unitQuantity: z.string().optional().nullable(),
  sellByWeight: z.string().optional().nullable(),
  averageWeight: z.array(z.string()).optional().nullable(),
  inventoryAvailable: z.union([z.string(), z.number()]).optional().nullable(),
  aisleLocation: z.string().optional().nullable(),
  maxPurchaseQty: numberish.optional().nullable(),
  dispItemSizeQty: z.string().optional().nullable(),
  dispUnitOfMeasure: z.string().optional().nullable(),
  promoDescription: z.string().optional().nullable(),
  promoEndDate: z.string().optional().nullable(),
});

export type ProductDoc = z.infer<typeof ProductDocSchema>;

const UNIT_NAMES: Record<string, string> = {
  POUND: "lb",
  LB: "lb",
  OZ: "oz",
  EACH: "ea",
  EA: "ea",
};
const WEIGHED = new Set(["W", "P"]);

function unitName(raw: string | null | undefined): string {
  if (!raw) return "unit";
  return UNIT_NAMES[raw.toUpperCase()] ?? raw.toLowerCase();
}

function size(doc: ProductDoc): string | null {
  if (!doc.dispItemSizeQty || !doc.dispUnitOfMeasure) return null;
  return `${doc.dispItemSizeQty} ${unitName(doc.dispUnitOfMeasure)}`;
}

function averageWeightLb(doc: ProductDoc): number | null {
  const weight = Number(doc.averageWeight?.[0] ?? 0);
  return weight > 0 ? weight : null;
}

function pricing(
  doc: ProductDoc,
): Pick<Product, "price" | "regularPrice" | "onSale" | "unitPrice"> {
  const regularPrice = doc.basePrice ?? null;
  return {
    price: doc.price,
    regularPrice,
    onSale: regularPrice !== null && doc.price < regularPrice,
    unitPrice: doc.pricePer ? { amount: doc.pricePer, unit: unitName(doc.unitQuantity) } : null,
  };
}

function promotion(doc: ProductDoc): Pick<Product, "promo" | "promoEnds"> {
  return { promo: doc.promoDescription?.trim() || null, promoEnds: doc.promoEndDate ?? null };
}

function weight(doc: ProductDoc): Pick<Product, "soldByWeight" | "averageWeightLb"> {
  const soldByWeight = WEIGHED.has(doc.sellByWeight ?? "");
  return { soldByWeight, averageWeightLb: soldByWeight ? averageWeightLb(doc) : null };
}

function shelf(doc: ProductDoc): Pick<Product, "inStock" | "aisle" | "maxQuantity"> {
  return {
    inStock: String(doc.inventoryAvailable ?? "1") === "1",
    aisle: doc.aisleLocation || null,
    maxQuantity: doc.maxPurchaseQty ?? null,
  };
}

/** Maps one site product to the clean `Product` Claude sees. `couponIds` come from the reply's offers. */
export function productFromDoc(doc: ProductDoc, couponIds: string[]): Product {
  return {
    id: String(doc.pid ?? doc.id ?? ""),
    upc: String(doc.upc),
    name: doc.name,
    size: size(doc),
    ...pricing(doc),
    ...promotion(doc),
    ...weight(doc),
    ...shelf(doc),
    couponIds,
  };
}
