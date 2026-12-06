import { z } from "zod";
import type { Product } from "../domain/Product";
import { ApiChangedError } from "../errors/ApiChangedError";
import { InvalidInputError } from "../errors/InvalidInputError";
import { CatalogResponseSchema, OffersDataSchema, productsFrom } from "../parsers/catalogResponse";
import type { AccountContext } from "./AccountContext";
import { DirectOperation } from "./DirectOperation";
import { PRODUCT_SUBSCRIPTION_KEY } from "./productSubscriptionKey";
import type { SiteRequest } from "./SiteRequest";

const ParamsSchema = z.strictObject({
  productId: z.string().regex(/^\d+$/, "product ids are numbers"),
});
type Params = z.infer<typeof ParamsSchema>;

const ReplySchema = z.object({
  catalog: z.object({ response: CatalogResponseSchema.extend({ offersData: OffersDataSchema }) }),
});

export class ProductOperation extends DirectOperation<Params, Product> {
  readonly name = "product";
  readonly paramsSchema = ParamsSchema;

  protected build(ctx: AccountContext, params: Params): SiteRequest {
    const url = new URL("/abs/pub/xapi/product/v2/pdpdata", ctx.banner.homeUrl);
    const query = {
      bpn: params.productId,
      banner: ctx.banner.id,
      storeId: ctx.storeId,
      bannerId: "33",
    };
    Object.entries({ ...query, includeOffer: "true", pgm: "abs", guest: "false" }).forEach(
      ([k, v]) => url.searchParams.set(k, v),
    );
    return {
      method: "GET",
      url,
      headers: { "ocp-apim-subscription-key": PRODUCT_SUBSCRIPTION_KEY },
    };
  }

  protected parse(body: unknown, params: Params): Product {
    const reply = ReplySchema.safeParse(body);
    if (!reply.success) throw new ApiChangedError(this.name);
    const { offersData, ...response } = reply.data.catalog.response;
    const [product] = productsFrom(response, offersData);
    if (!product) throw new InvalidInputError(`no product with id ${params.productId}`);
    return product;
  }
}
