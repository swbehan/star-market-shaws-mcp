import { z } from "zod";
import type { Coupon } from "../domain/Coupon";
import { ApiChangedError } from "../errors/ApiChangedError";
import { couponProgram } from "./couponProgram";
import { dateOf } from "./dateOf";

const GalleryOfferSchema = z.object({
  offerId: z.string(),
  name: z.string(),
  description: z.string(),
  offerPgm: z.string(),
  offerPrice: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
  endDate: z.union([z.number(), z.string()]).optional().nullable(),
});

const GalleryReplySchema = z.object({
  companionGalleryOffer: z.record(z.string(), z.unknown()),
});

function couponFrom(offer: z.infer<typeof GalleryOfferSchema>): Coupon | null {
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

/** The coupon gallery reply as coupons. Offers of an unknown program are skipped. */
export function couponsFromGallery(raw: unknown): Coupon[] {
  const reply = GalleryReplySchema.safeParse(raw);
  if (!reply.success) throw new ApiChangedError("coupons");
  const offers = Object.values(reply.data.companionGalleryOffer).map((offer) => {
    const parsed = GalleryOfferSchema.safeParse(offer);
    if (!parsed.success) throw new ApiChangedError("coupons");
    return parsed.data;
  });
  return offers.map(couponFrom).filter((coupon): coupon is Coupon => coupon !== null);
}
