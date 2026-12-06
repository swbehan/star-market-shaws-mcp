import { z } from "zod";
import type { Coupon } from "../domain/Coupon";
import type { Product } from "../domain/Product";
import { ApiChangedError } from "../errors/ApiChangedError";
import { CatalogResponseSchema, OffersDataSchema, productsFrom } from "../parsers/catalogResponse";
import { couponsFromOffersData } from "../parsers/couponsFromOffersData";
import type { AccountContext } from "./AccountContext";
import { productIdSchema } from "./cartLineParams";
import { DirectOperation } from "./DirectOperation";
import { PRODUCT_SUBSCRIPTION_KEY } from "./productSubscriptionKey";
import type { SiteRequest } from "./SiteRequest";

/** The most products the batch call is asked for at once. */
export const PRODUCT_BATCH_SIZE = 30;

const ParamsSchema = z.strictObject({
  productIds: z.array(productIdSchema).min(1).max(PRODUCT_BATCH_SIZE),
});
type Params = z.infer<typeof ParamsSchema>;
export type ProductCoupons = { products: Product[]; coupons: Coupon[] };

const ReplySchema = z.object({
  response: CatalogResponseSchema.extend({ offersData: OffersDataSchema }),
});

/** Several products and the coupons linked to them, in one call to the site's batch product service. */
export class ProductCouponsOperation extends DirectOperation<Params, ProductCoupons> {
  readonly name = "product-coupons";
  readonly paramsSchema: z.ZodType<Params> = ParamsSchema;

  protected build(ctx: AccountContext, params: Params): SiteRequest {
    const url = new URL("/abs/pub/xapi/catalog/products-by-bpn", ctx.banner.homeUrl);
    const query = {
      bpn: params.productIds.join(","),
      banner: ctx.banner.id,
      "store-id": ctx.storeId,
      includeOffer: "true",
    };
    Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, value));
    return {
      method: "GET",
      url,
      headers: { "ocp-apim-subscription-key": PRODUCT_SUBSCRIPTION_KEY },
    };
  }

  protected parse(body: unknown): ProductCoupons {
    const reply = ReplySchema.safeParse(body);
    if (!reply.success) throw new ApiChangedError(this.name);
    const { offersData, ...response } = reply.data.response;
    const products = productsFrom(response, offersData);
    const upcToProductId = new Map(products.map((product) => [product.upc, product.id]));
    return { products, coupons: couponsFromOffersData(offersData, upcToProductId) };
  }
}
