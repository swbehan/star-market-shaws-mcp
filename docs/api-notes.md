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
  `x-swyconsumerdirectorypro` (a JWT for the logged-in user). Where the page gets the
  last three is not yet confirmed; to be found in the Phase 1 extension spike.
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
- Coupon clipping headers (`x-ibm-client-id`, `x-ibm-client-secret`,
  `x-swyconsumerdirectorypro`) were not found in storage or cookies; to be worked out
  in Phase 3 (the site's own coupon page may have to do the clipping).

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

- List all: `GET /abs/pub/xapi/offers/companiongalleryoffer?storeId=<store>` →
  `{ companionGalleryOffer: { <offerId>: { offerId, name, brand, description, offerPrice,
category, startDate, endDate (epoch ms strings), limits, offerPgm, status, ... } } }`.
  About 380 offers for one store.
- Clip: `POST /abs/pub/web/j4u/api/offers/clip?storeId=<store>` with
  `{ items: [{ clipType: "C", itemId: <offerId>, itemType: "PD" }, { clipType: "L", itemId: <offerId>, itemType: "PD" }] }`
  (the page sends a "C" and an "L" entry for one offer). Response echoes items with
  `status: 1` on success and a `clipId`.
- Fixtures: `coupons-gallery.json`, `clip.json`.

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
