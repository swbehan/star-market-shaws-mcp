import {
  AddToCartOperation,
  ClipOperation,
  CouponsOperation,
  errorFromWire,
  GetCartOperation,
  OperationRegistry,
  ProductCouponsOperation,
  ProductOperation,
  RemoveFromCartOperation,
  RequestGuard,
  SearchOperation,
  UpdateCartItemOperation,
  supportedBanners,
  type WireError,
} from "@smsmcp/shared";
import { AccountContextLoader } from "./AccountContextLoader";
import { ContentMain } from "./ContentMain";
import { ContentRuntime } from "./ContentRuntime";
import { CouponClientRequester } from "./CouponClientRequester";
import { RateLimiter } from "./RateLimiter";
import { SameOriginPageFetcher } from "./SameOriginPageFetcher";
import { SearchReplyRelay } from "./SearchReplyRelay";
import { storeLocation } from "./storeLocation";

type SearchPageReply = { ok: true; body: unknown } | { ok: false; error: WireError };

async function loadSearchPage(url: URL, query: string): Promise<unknown> {
  const reply = (await chrome.runtime.sendMessage({
    kind: "load-search-page",
    url: url.toString(),
    query,
  })) as SearchPageReply;
  if (!reply.ok) throw errorFromWire(reply.error);
  return reply.body;
}

const banners = supportedBanners();
const guard = new RequestGuard();
const fetcher = new SameOriginPageFetcher();
const coupons = new CouponsOperation(guard);
const productCoupons = new ProductCouponsOperation(guard);
const couponClient = new CouponClientRequester(window);
const main = new ContentMain({
  operations: new OperationRegistry([
    new SearchOperation(guard),
    new ProductOperation(guard),
    new GetCartOperation(guard),
    new AddToCartOperation(guard),
    new UpdateCartItemOperation(guard),
    new RemoveFromCartOperation(guard),
    coupons,
    productCoupons,
    new ClipOperation(guard, coupons, productCoupons),
  ]),
  contexts: new AccountContextLoader(fetcher, banners, location.host, () => couponClient.request()),
  runtime: new ContentRuntime(fetcher, loadSearchPage, new RateLimiter(1000)),
  limiter: new RateLimiter(),
  storeLocation: () => storeLocation(localStorage),
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.kind !== "bridge") return false;
  void main.handle(message.request).then(sendResponse);
  return true;
});

new SearchReplyRelay(window, (message) => void chrome.runtime.sendMessage(message)).install();
