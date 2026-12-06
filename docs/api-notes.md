# Star Market / Shaw's internal API notes

What the sites' own pages call, recorded 2026-12-05 on starmarket.com with Chrome DevTools
("Export HAR (sanitized)"), after logging in. Shaw's has not been recorded yet; the page
config lists both as Albertsons banners on the same platform, and calls take a
`banner=starmarket|shaws` parameter, so they are expected to match.

This is not a public API. It can change without notice. Every call is made from inside a
logged-in store tab by the extension, never from Node.

Personal values (customer ID, household ID, ZIP code, tokens) appear in some URLs and
headers below as placeholders. They stay in the browser: the extension fills them in, and
the MCP server never sees them.

## Bot protection

- The site sits behind Imperva (`x-cdn: Imperva`, `incap_ses_*` / `visid_incap_*` cookies,
  a sensor script that POSTs to an obfuscated same-site path).
- A Playwright-controlled Chrome was blocked with "Access denied, Error 15" during sign-in.
  Calls made from the user's own browser tab work. We don't try to get around this.

## Common request details

- Host: `www.starmarket.com` (Shaw's: `www.shaws.com`). Sign-in session refresh runs on
  `ciam.albertsons.com`; we never call it.
- Most `/abs/pub/xapi/...` calls need an `ocp-apim-subscription-key` header. The values
  are public, per service, and come from the page's config
  (`SWY.CONFIGSERVICE.initWcaxXapiConfig(...)`); different services use different keys.
- Coupon (`j4u`) calls send `x-swy_api_key: emjou`, `x-swy_banner: <banner>`,
  `x-swy_version`, `x-ibm-client-id`, `x-ibm-client-secret`, and
  `x-swyconsumerdirectorypro` (the user's `SWY_SHOP_TOKEN`). Details in "Coupons and
  deals".
- `storeId` is the user's chosen store (a number such as `9001`).

## Findings from the live extension test (2026-12-05)

Tested with a throwaway extension in the author's logged-in Chrome (content script,
same-origin `fetch`).

- **Account context:** `GET /bin/safeway/unified/userinfo` (same origin, cookies only)
  returns JSON with `shopStoreId`, `customerId`, `UUID`, `shopZipcode` and
  `SWY_SHOP_TOKEN` (a JWT), among personal fields we never read (name, email, phone,
  addresses, club card). All of these stay inside the extension.
- **Direct calls that work from the content script:** store lookup, product details
  (`pdpdata`), products by ID (`products-by-bpn`), the coupon list
  (`companiongalleryoffer`, 379 offers), and the cart.
- **Cart calls need `Authorization: Bearer <SWY_SHOP_TOKEN>`.** Without it they return 401. With it, cart read and add return 200. (Chrome's sanitized HAR export strips
  `Authorization`, which is why the recording didn't show it.) The page also sends
  `x-swy-client-id`, `slotsRequired`, `Sort-Order`, `includeUnselectedItems`,
  `allowselectivecartexperience`, `Ocp-Apim-Trace`; not needed for read/add.
- **Cart replies return `itemId` as a number** even though requests send it as a string.
  Compare as strings.
- **Search cannot be called directly.** `pgmsearch` requires a 19-digit `request-id`
  whose first 13 digits are computed by the site's own page code and checked by the
  server (a fresh value returns `appCode 400, "Search encountered a problem ...
OSSR0033-R"`). It isn't a timestamp and isn't stored in cookies or storage. We do not
  reproduce it. Instead, the extension loads the site's search results page
  (`/shop/search-results.html?q=<text>&tab=products`) in its own background tab and
  reads the reply to the page's own `pgmsearch` request.
- Search doesn't need the account IDs or a login token.
- Coupon clipping headers: worked out in Phase 3; see "Coupons and deals".

## Calls

### Store lookup by ZIP (no login needed)

`GET /abs/pub/xapi/storeresolver/v2/all?zipcode=<zip>&size=…&radius=…&excludeBanners=none&includeNonMigratedStores=true`

- Status 206 is normal. Response has `instore`, `pickup` and `delivery` groups, each
  `{ count, stores: [...] }`. Store fields include `locationId`, `polarisBannerName`,
  `domainName`, `address`, `distance`, `isPickupStore`, `isDUGStore` (Drive Up & Go).
- Fixture: `tests/fixtures/starmarket/stores-by-zip.json`.

### User's chosen store

- Read: `GET /abs/pub/cnc/ucaservice/api/uca/customers/<customer-uuid>/stores` →
  `{ stores: [{ storeId, storePreference, services, address, banner, ... }] }`.
- Change: `POST` to the same path. **This writes the preferred store on the user's
  account**, and the page also sends `PUT /abs/pub/erums/cartservice/api/v2/cart/preferences`.

### Search

`GET /abs/pub/xapi/pgmsearch/v1/search/products?q=<text>&rows=30&start=0&storeid=<store>&banner=<banner>&channel=instore&includeOffer=…&...`

- Products: `primaryProducts.response.docs[]`; count in `numFound`. **With no hits,
  `docs` is absent** (not an empty array).
- Product fields used: `pid`/`id` (product ID, also called BPN), `upc`, `name`,
  `price` (current price, member/club price when on promo), `basePrice` (regular price),
  `pricePer` / `basePricePer` (unit price) with `unitOfMeasure` / `unitQuantity`,
  `promoDescription`, `promoEndDate`, `inventoryAvailable` (`"1"`/`"0"`),
  `channelInventory.pickup|delivery|instore`, `sellByWeight` (`"I"` each, `"P"` priced
  per pound with `averageWeight`), `dispItemSizeQty` + `dispUnitOfMeasure` (size),
  `aisleLocation`, `maxPurchaseQty`.
- Coupons linked to results: `offersData.upcs[<upc>].offers[<offerId>]` with
  `description`, `clipId` (present if already clipped), `deliveryChannel`, dates.
- Older endpoint `GET /abs/pub/xapi/search/products` also exists (autosuggest).
- Fixtures: `search-bananas.json`, `search-ground-beef.json` (has per-pound items),
  `search-empty.json`, `search-offers-data.json`.

### Product details

`GET /abs/pub/xapi/product/v2/pdpdata?bpn=<productId>&banner=<banner>&storeId=<store>&bannerId=…&includeOffer=…`

- Product in `catalog.response.docs[0]` (same fields as search), plus `nutritionPanels`.
- Batch: `GET /abs/pub/xapi/catalog/products-by-bpn?bpn=<id>,<id>,...&banner=…&store-id=…`.
- Fixture: `product.json`.

### Coupons and deals

Checked live on starmarket.com on 2026-12-05 and 2026-12-06 with a throwaway extension in
the author's logged-in Chrome.

- **List all:** `GET /abs/pub/xapi/offers/companiongalleryoffer?storeId=<store>&rand=<cache-buster>&includeRedmBonusPathFPOffers=…`
  with headers `Authorization: Bearer <SWY_SHOP_TOKEN>`, `X-SWY_API_KEY: emjou`,
  `X-SWY_VERSION: 1.0`, `X-SWY_BANNER: <banner>`, `X-SWY-APPLICATION-TYPE: web`.
  Reply: `{ companionGalleryOffer: { <offerId>: { offerId, name, brand, description,
offerPrice, category, startDate, endDate (epoch ms strings), limits, offerPgm, status, ... } } }`.
  About 385 offers for one store: `offerPgm` `MF` (manufacturer), `SC` (store), `PD`
  (personalized "for U"); `status` `C` clipped, `U` not. **No product or UPC fields**:
  which products a coupon covers comes from product replies.
  The page also sends `includeRedmBonusPathFPOffers`, but the call works without it: the
  extension sends only `storeId` and `rand` (Phase 1 read the list with `storeId` alone).
- **Value text** (`offerPrice`) seen: `$N OFF` / `$N off` (most), `$N.NN each` /
  `$N.NN  Each`, `$N.NN per lb.`, and ones we don't count: `$N REBATE via Venmo or PayPal`,
  `Earn NX Points*`, `N% OFF`, `FREE …`, `Buy N, get N FREE`, `N for $N.NN`, `$N off*`,
  `$N off Bread`.
- **Products with their coupons, in one call:**
  `GET /abs/pub/xapi/catalog/products-by-bpn?bpn=<id>,<id>&banner=<banner>&store-id=<store>&includeOffer=true`
  with the product service's `ocp-apim-subscription-key`. Reply `response.docs[]` (same
  product fields as search) and `response.offersData.upcs[<upc>].offers[<offerId>]`.
  Most offers there are **not coupons**: hidden store promotions (`isClippable: false`,
  `isDisplayable: false`) and automatic deals ("Buy 1 Get 1 50% Off", `isClippable:
false`). One test product had 19 offers and one real coupon. Only `isClippable: true`
  offers count as coupons. Coupon fields: `offerPgm`, `ecomDescription` /
  `forUDescription` (value text, may have extra spaces), `description`, `minPurchaseQty`,
  `maxPurchaseQty`, `endDate`, `clipId` (present when clipped).
- **Clip:** `POST /abs/pub/web/j4u/api/offers/clip?storeId=<store>` with
  `{ items: [{ clipType: "C", itemId: <offerId>, itemType: <offerPgm> }, { clipType: "L", ... }] }`.
  `itemType` must be the coupon's own program (`MF`, `SC` or `PD`); a wrong one is
  refused with `EMJOC4012E` "Invalid item type." Headers, all built by the extension:
  `X-IBM-Client-Id` and `X-IBM-Client-Secret` (public, the same for every visitor; the
  page keeps them in `window.SWY.CONFIGSERVICE.datapowerConfig`),
  `X-swyConsumerDirectoryPro: <SWY_SHOP_TOKEN>`, `X-SWY_API_KEY: emjou`,
  `X-SWY_VERSION: 1.1`, `X-SWY_BANNER: <banner>`, `Content-Type: application/json`. The
  page also sends `SWY_SSO_TOKEN` and `x-swy-correlation-id`; the clip works without them.
- **Clip reply** is HTTP 200 either way. Success: every item `status: 1` with a `clipId`
  and `clipTs` (account-specific; never passed on). Refusal: `status: 0` with
  `errorCd` / `errorMsg`. `EMJOC4007E` "Duplicate, item already clipped".
- **The cart applies clipped coupons.** Each cart line has `savings[]` entries with
  `offerId`, `programCode` (`MF`/`SC`/`PD` for coupons, others such as `SPD` for
  store-wide promotions like "10% Off Basket"), `discountAmount` (for the whole line),
  `displayOfferTxt`, `discountMessage`, `isClippable`, `clipIds` (`["Once Per Offer",
<clipId>]` when clipped; the other entries are usage limits such as `Once Per Transaction`
  or `No Limit`, and only an all-digit entry is a clip id). The server counts a saving as a
  coupon only when its program is `MF`/`SC`/`PD` and `isClippable` is true; anything else is
  a promotion. The cart's totals already include them. **A clippable coupon
  that isn't clipped yet does not appear in `savings[]`**, so the cart can't be used to
  find coupons to clip.
- Fixtures: `coupons-gallery.json` (10 offers: every program, clipped and not, each value
  format), `products-by-bpn-offers.json` (two products; offers trimmed to the clippable
  one plus three that aren't), `clip.json`, `clip-refused.json`,
  `cart-coupon-unclipped.json` (as recorded: an item with an unclipped coupon, empty
  `savings`), `cart-coupons.json` (the same cart with a coupon and a promotion in
  `savings`, copied from a logged reply; its totals were not adjusted).

### Cart

All on `/abs/pub/erums/cartservice/api/v2/cart/...` with query
`storeId=<store>&serviceType=<Delivery|Pickup>&zipCode=<zip>&cartCategoryList=1P,3P_MARKETPLACE,1P_Wine`.

- Read: `POST .../cart/customer/<customer-id>` body `{ preferenceList: [{ cartCategory }] }`.
- Add: `POST .../cart/items` body
  `{ preferenceList, cartItemsList: [{ itemId: <productId>, qty, comments: "", isSnsSub: false }], cartCategory: "abs" }`.
- Change quantity: same `POST .../cart/items`, with the line's `entryId` in the item.
- Remove: `DELETE .../cart/items` body `{ preferenceList, cartItemsList: [{ itemId, entryId }], cartCategory }`.
- Response: `{ multiCartSummary: { originalTransactionTotal, transactionTotal,
finalTransactionTotal, totalEstimatedSavings, totalAvailableItems, ... },
carts: [{ storeId, banner, serviceType, cartItemsList, summary, ... }], errors }`.
- Fixtures: `cart-get-empty.json`, `cart-get.json` (a per-item and a per-pound line),
  `cart-add.json`, `cart-update.json`, `cart-remove.json`, `cart-clamped.json` (a
  quantity of 999 capped to 99).

Found in the Phase 2 live check (2026-12-05, Star Market only; the Shaw's cart has not been
checked yet, and is expected to match):

- **Headers.** Cart calls need `Authorization: Bearer <SWY_SHOP_TOKEN>` and
  `ocp-apim-subscription-key: ce4dc2965ed34e6288cdad05f2ef2ed2` (the cart service's
  public key from the page config; the product key is refused). Nothing else is needed.
  Without the key: 401 "missing subscription key". Logged out (no token): 401.
- **Path id.** `cart/customer/<customerId>` from `userinfo`. The account's `UUID` is
  refused (401 "Not Authorized").
- **Service type.** `userinfo.preference` holds it (`DELIVERY`). The cart returns the
  same lines whichever `serviceType` the query sends, and its reply says `Delivery`.
  But `preference` is the site's last mode, not always a service type: on 2026-12-06,
  after the coupons page, it said `J4U`, and the cart read with `serviceType=J4U`
  answered **400 Bad Request**, while the same call with `Delivery` answered 200. The
  extension sends `preference` only when it is `DELIVERY` or `PICKUP`, otherwise `DELIVERY`.
- **Adding a product already in the cart** (`POST cart/items` with no `entryId`)
  answers 200 with no error and keeps a single line. Whether it adds to or replaces the
  quantity was not settled; the tools never send it.
- **Too large a quantity is not refused.** `qty: 999` answers 200 with empty `errors`,
  and the line comes back at the item's `maxPurchaseQty` (99). Compare the returned
  quantity with the requested one.
- **Per-pound items** (`sellByWeight: "P"`, `quantityType: "WV"`): `qty` counts pieces.
  `selectedWeight` = `qty` × `averageWeight` (lb), `price` is per piece, and
  `totalPrice` = `qty` × `price`.
- `itemId` comes back as a number; compare as strings.

## Must never be called (guard denylist)

- Pickup/delivery slots: `/abs/pub/osdp/reservationservice/...` (`reservation`, `slots`).
- Subscriptions and orders: `/abs/pub/osar/...`, `/osar/snsorderorch/...`,
  `/erums/subscriptionservice/...`.
- Anything with `checkout`, `order` (submit), or `payment` in the path.
- Account and sign-in: `ciam.albertsons.com`, `/bin/safeway/unified/userinfo` (read
  only inside the extension, if needed for the customer ID), the store-preference `POST`.
