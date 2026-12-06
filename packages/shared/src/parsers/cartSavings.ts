import { z } from "zod";
import type { CouponSaving } from "../domain/Cart";
import { ApiChangedError } from "../errors/ApiChangedError";
import { MAY_HOLD_ACCOUNT_DATA } from "./cartReply";
import { couponProgram } from "./couponProgram";

const SavingSchema = z.object({
  offerId: z.union([z.number(), z.string()]).transform(String),
  programCode: z.string().optional().nullable(),
  displayOfferTxt: z.string().optional().nullable(),
  discountMessage: z.string().optional().nullable(),
  discountAmount: z.union([z.number(), z.string()]).transform(Number).refine(Number.isFinite),
  isClippable: z.boolean().optional().nullable(),
  clipIds: z.array(z.string()).optional().nullable(),
});

/** Real clip ids are numbers; the list also holds usage limits such as "Once Per Offer" or "No Limit". */
const CLIP_ID = /^\d+$/;

function safeText(text: string | null | undefined): string {
  const trimmed = (text ?? "").trim();
  return MAY_HOLD_ACCOUNT_DATA.test(trimmed) ? "" : trimmed;
}

/**
 * What a cart line saves: its coupons and the store's promotions. Clip ids only decide `clipped`; they are never kept.
 * The site sends a plain number (0) instead of a list on lines with nothing applied.
 */
export function cartSavings(items: unknown, operation = "cart"): CouponSaving[] {
  if (items == null || typeof items === "number") return [];
  const parsed = z.array(SavingSchema).safeParse(items);
  if (!parsed.success) throw new ApiChangedError(operation);
  return parsed.data.map((saving) => ({
    couponId: saving.offerId,
    kind: couponProgram(saving.programCode) && saving.isClippable ? "coupon" : "promotion",
    text: safeText(saving.displayOfferTxt || saving.discountMessage),
    amount: saving.discountAmount,
    clipped: (saving.clipIds ?? []).some((id) => CLIP_ID.test(id)),
  }));
}
