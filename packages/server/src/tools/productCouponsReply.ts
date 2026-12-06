import { z } from "zod";
import { ApiChangedError, CouponSchema, ProductSchema } from "@smsmcp/shared";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";

const ProductCouponsReply = z.object({
  products: z.array(ProductSchema),
  coupons: z.array(CouponSchema),
});

/** The products and coupons the store returns for some product ids, checked once here. */
export async function productCoupons(productIds: string[], bridge: ExtensionBridge) {
  const reply = ProductCouponsReply.safeParse(await bridge.call("product-coupons", { productIds }));
  if (!reply.success) throw new ApiChangedError("product-coupons");
  return reply.data;
}
