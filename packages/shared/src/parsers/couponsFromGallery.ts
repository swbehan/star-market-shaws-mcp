import { z } from "zod";
import type { Coupon } from "../domain/Coupon";
import { ApiChangedError } from "../errors/ApiChangedError";
import { couponProgram } from "./couponProgram";
import { dateOf } from "./dateOf";

const GalleryOfferSchema = z.object({
  offerId: z.string(),
  name: z.string(),
  description: z.string(),
  brand: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  offerPgm: z.string(),
  offerPrice: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
  endDate: z.union([z.number(), z.string()]).optional().nullable(),
});

const GalleryReplySchema = z.object({
  companionGalleryOffer: z.record(z.string(), z.unknown()),
});

function couponFrom(offer: GalleryOffer): Coupon | null {
  const program = couponProgram(offer.offerPgm);
  if (!program) return null;
  return {
    id: offer.offerId,
    name: offer.name,
    description: offer.description,
    value: offer.offerPrice?.trim() || null,
    program,
    clipped: offer.status === "C",
    endsOn: dateOf(offer.endDate),
    minQuantity: null,
    productIds: [],
  };
}

type GalleryOffer = z.infer<typeof GalleryOfferSchema>;

function matches(offer: GalleryOffer, query: string): boolean {
  const fields = [offer.name, offer.brand, offer.description, offer.category, offer.offerPrice];
  return fields.some((text) => (text ?? "").toLowerCase().includes(query));
}

/**
 * The coupon gallery reply as coupons, optionally only those whose name, brand, description,
 * category or value holds `query`. Offers of an unknown program are skipped.
 */
export function couponsFromGallery(raw: unknown, query?: string): Coupon[] {
  const reply = GalleryReplySchema.safeParse(raw);
  if (!reply.success) throw new ApiChangedError("coupons");
  const offers = Object.values(reply.data.companionGalleryOffer).map((offer) => {
    const parsed = GalleryOfferSchema.safeParse(offer);
    if (!parsed.success) throw new ApiChangedError("coupons");
    return parsed.data;
  });
  const wanted = query?.toLowerCase();
  return offers
    .filter((offer) => !wanted || matches(offer, wanted))
    .map(couponFrom)
    .filter((coupon): coupon is Coupon => coupon !== null);
}
