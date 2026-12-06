import { z } from "zod";
import type { Coupon } from "../domain/Coupon";
import { ApiChangedError } from "../errors/ApiChangedError";
import { couponProgram } from "./couponProgram";
import { dateOf } from "./dateOf";

const GateSchema = z.object({
  isClippable: z.boolean().optional(),
  deleted: z.boolean().optional(),
  offerPgm: z.string().optional(),
});

const OfferSchema = z.object({
  offerId: z.string(),
  offerPgm: z.string(),
  brand: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  ecomDescription: z.string().optional().nullable(),
  forUDescription: z.string().optional().nullable(),
  endDate: z.union([z.number(), z.string()]).optional().nullable(),
  clipId: z.string().optional().nullable(),
  minPurchaseQty: z.number().optional().nullable(),
});

type Offer = z.infer<typeof OfferSchema>;
type UpcOffers = { offers?: Record<string, unknown> | null };

/** A real coupon: clippable, not deleted, and in the manufacturer, store or For U program. Other offers are promotions. */
function isCoupon(raw: unknown): boolean {
  const gate = GateSchema.safeParse(raw);
  if (!gate.success) return false;
  return (
    gate.data.isClippable === true &&
    !gate.data.deleted &&
    couponProgram(gate.data.offerPgm) !== null
  );
}

/** The ids of the offers on one UPC that are real coupons. */
export function couponIdsOn(upcOffers: Record<string, unknown> | null | undefined): string[] {
  return Object.entries(upcOffers ?? {})
    .filter(([, offer]) => isCoupon(offer))
    .map(([id]) => id);
}

function couponFrom(offer: Offer, productId: string): Coupon {
  const program = couponProgram(offer.offerPgm)!;
  return {
    id: offer.offerId,
    name: offer.brand?.trim() || offer.offerId,
    description: offer.description?.trim() ?? "",
    value: (offer.ecomDescription ?? offer.forUDescription)?.trim() || null,
    program,
    clipped: Boolean(offer.clipId),
    endsOn: dateOf(offer.endDate),
    minQuantity: offer.minPurchaseQty ?? null,
    productIds: [productId],
  };
}

/** The coupons in a reply's per-UPC offers. An offer seen on several UPCs is one coupon with all their products. */
export function couponsFromOffersData(
  offersData: { upcs: Record<string, UpcOffers> } | null | undefined,
  upcToProductId: Map<string, string>,
): Coupon[] {
  const byId = new Map<string, Coupon>();
  for (const [upc, entry] of Object.entries(offersData?.upcs ?? {})) {
    const productId = upcToProductId.get(upc);
    if (!productId) continue;
    for (const raw of Object.values(entry.offers ?? {}).filter(isCoupon)) {
      const parsed = OfferSchema.safeParse(raw);
      if (!parsed.success) throw new ApiChangedError("coupons");
      const coupon: Coupon = byId.get(parsed.data.offerId) ?? couponFrom(parsed.data, productId);
      if (!coupon.productIds.includes(productId)) coupon.productIds.push(productId);
      byId.set(coupon.id, coupon);
    }
  }
  return [...byId.values()];
}
