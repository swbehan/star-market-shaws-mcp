import { z } from "zod";
import type { ClipResult, Coupon } from "../domain/Coupon";
import type { RequestGuard } from "../guard/RequestGuard";
import { cartEntries } from "../parsers/cartEntries";
import type { AccountContext } from "./AccountContext";
import { cartRequest } from "./cartRequest";
import { clipOne } from "./clipOne";
import type { CouponsOperation } from "./CouponsOperation";
import { requireCouponClient } from "./j4uHeaders";
import type { Operation } from "./Operation";
import type { OperationRuntime } from "./OperationRuntime";
import { PRODUCT_BATCH_SIZE, type ProductCouponsOperation } from "./ProductCouponsOperation";
import { type CartCallDeps, sendCartRequest } from "./sendCartRequest";

const ParamsSchema = z.strictObject({
  couponIds: z
    .array(z.string().regex(/^\d+$/, "coupon ids are numbers"))
    .min(1)
    .max(10)
    .refine((ids) => new Set(ids).size === ids.length, "coupon ids repeat"),
});
type Params = z.infer<typeof ParamsSchema>;

function batches(ids: string[]): string[][] {
  const result: string[][] = [];
  for (let start = 0; start < ids.length; start += PRODUCT_BATCH_SIZE)
    result.push(ids.slice(start, start + PRODUCT_BATCH_SIZE));
  return result;
}

/**
 * Clips coupons to the account, but only ones that cover a product in the cart, and one
 * paced request at a time. A coupon's link to the cart comes from the product data: the
 * cart itself lists only coupons that are clipped already. The coupon list (for clipped
 * state and program) is read only when some requested coupon is linked.
 */
export class ClipOperation implements Operation<Params, ClipResult[]> {
  readonly name = "clip";
  readonly paramsSchema: z.ZodType<Params> = ParamsSchema;

  constructor(
    private readonly guard: RequestGuard,
    private readonly coupons: CouponsOperation,
    private readonly productCoupons: ProductCouponsOperation,
  ) {}

  async run(ctx: AccountContext, params: Params, runtime: OperationRuntime): Promise<ClipResult[]> {
    requireCouponClient(ctx);
    const deps: CartCallDeps = { guard: this.guard, runtime, name: this.name };
    const linked = await this.cartCoupons(deps, ctx);
    const listed = params.couponIds.some((id) => linked.has(id))
      ? new Map((await this.coupons.run(ctx, {}, runtime)).map((c) => [c.id, c]))
      : new Map<string, Coupon>();
    const results: ClipResult[] = [];
    for (const couponId of params.couponIds) {
      const coupon = linked.get(couponId);
      results.push(await this.clipLinked(deps, ctx, couponId, coupon, listed.get(couponId)));
    }
    return results;
  }

  /** The coupons linked to products in the cart, by id. */
  private async cartCoupons(deps: CartCallDeps, ctx: AccountContext): Promise<Map<string, Coupon>> {
    const cart = await sendCartRequest(deps, ctx, cartRequest(ctx, "POST", "customer", {}));
    const productIds = [...new Set(cartEntries(cart, this.name).map((entry) => entry.productId))];
    const linked = new Map<string, Coupon>();
    for (const batch of batches(productIds)) {
      const reply = await this.productCoupons.run(ctx, { productIds: batch }, deps.runtime);
      for (const coupon of reply.coupons) if (!linked.has(coupon.id)) linked.set(coupon.id, coupon);
    }
    return linked;
  }

  private async clipLinked(
    deps: CartCallDeps,
    ctx: AccountContext,
    couponId: string,
    linked: Coupon | undefined,
    listed: Coupon | undefined,
  ): Promise<ClipResult> {
    if (!linked) return { couponId, outcome: "not-in-cart" };
    if (listed?.clipped || linked.clipped) return { couponId, outcome: "already-clipped" };
    await deps.runtime.pace();
    return clipOne(deps, ctx, { ...linked, program: listed?.program ?? linked.program });
  }
}
