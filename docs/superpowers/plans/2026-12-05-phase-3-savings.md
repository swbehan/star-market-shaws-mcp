# Phase 3: Savings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Claude can list the coupons and "for U" deals that apply to products, clip only the ones that match items in the cart (paced, never in bulk), estimate an order's cost before the user says yes, show coupon savings in the cart, and follow a `plan_my_order` prompt from a list or meal to a filled cart and the store's final breakdown.

**Architecture:** Three new `Operation`s in `shared` run in the store tab: `coupons` (the store's coupon list), `product-coupons` (several products with their linked coupons in one batch call) and `clip` (reads the cart, checks each coupon is linked to a cart line, clips one coupon per paced request). The cart parser gains each line's `savings[]`. The server adds `list_coupons`, `clip_coupons`, `estimate_order` (a pure calculator over `product-coupons` data), and an MCP prompt registry with `plan_my_order`.

**Tech Stack:** unchanged (Node ≥ 22, TypeScript ESM strict, npm workspaces, `@modelcontextprotocol/sdk`, `zod`, `ws`, esbuild, Vitest, ESLint, Prettier).

**Spec:** `docs/superpowers/specs/2026-12-05-star-market-shaws-mcp-design.md`, especially "Phase 3 decisions (savings)". Site details: `docs/api-notes.md` → "Coupons and deals". Builds on `2026-12-05-phase-2-cart.md`.

## Global Constraints

- Never place an order. No checkout, order, payment, slot, reservation or subscription call. Phase 3 adds: every `/j4u/` path except `POST .../j4u/api/offers/clip` is denied (no unclip, no other coupon writes).
- No password, cookie or token is accepted as input, stored by the server, or sent to the server.
- Privacy: only coupon ID, name, description, value text, program, dates, minimum quantity, clipped yes/no and linked product IDs cross to the server. `clipId`s, `clipTs`, the client ID and secret, and the login token stay in the extension. `Coupon`, `CouponSaving`, `ClipResult` and the extended `CartLine` schemas are `.strict()`.
- Fixtures and docs hold no store number, ZIP code, customer ID, UUID or clip ID (the live check showed all of these in replies and URLs). Use the fake store `9001`.
- Unexpected replies → `ApiChangedError(<operation>)`. Never an empty or made-up list.
- Clip pacing: at least 1000 ms between clip requests, by the extension. At most 10 coupon IDs per `clip_coupons` call, one offer per request.
- Read-only mode refuses `clip_coupons` (`writes: true`). `list_coupons` and `estimate_order` are reads.
- Code rules from `AGENTS.md` (one class per file, ≤ 150 lines/file, ≤ 40 lines/function, constructor injection, named exports), enforced by ESLint.
- Laptop: work in the worktree `/Users/swbehan/star-market-shaws-mcp-phase-3` (branch `phase-3-savings`). Locally run only the test files you change, plus lint, typecheck and format. CI runs the full suite on push.

## Decisions made in this plan (author: confirm or change)

1. **Coupon links come from one batch call**, `products-by-bpn` with offers, for up to 30 products. It is used by `list_coupons(product_ids)`, `estimate_order` and the clip check. If Task 1 finds that the batch reply has no `offersData`, fall back to `pdpdata` per product, paced by the same limiter.
2. **`estimate_order` counts at most one coupon per line**: the one that saves most. Others on that line are listed as "not counted: one coupon per item", since stacking rules aren't known.
3. **Coupon values read exactly:** `$N OFF` (once per line when quantity ≥ minimum), `$N.NN each` (per unit), and `$N.NN per lb.` (only for per-pound products with a per-lb unit price and an average weight). Everything else ("Earn 4X Points", "Buy 2 save…", percentages) is "not counted". Task 1 may add formats it actually sees, with a test for each.
4. **Only `MF`, `SC` and `PD` offers are coupons.** Other programs in product or cart data (such as the store's `SPD` "10% Off Basket") show in the cart as promotions and are never clipped.
5. **`clip_coupons` returns one outcome per coupon**: `clipped`, `already-clipped` (also when the store answers `EMJOC4007E`), `refused` (with the store's message, sanitized like cart refusals), or `not-in-cart`. One refusal doesn't stop the rest.

## Review Focus

1. A coupon ID that's real but covers nothing in the cart → `not-in-cart`, and no clip request is sent. Test in Task 4.
2. A coupon that's already clipped (from the list, or `EMJOC4007E` from the store) → `already-clipped`, not an error. Test in Task 4.
3. The page has no client ID / secret in its inline config, for example a logged-out page or a changed site → `clip` fails with `ApiChangedError("clip")` before any request. List and estimate still work. Test in Task 3.
4. `estimate_order` with a product ID the store doesn't return, or out of stock → that line says so and is left out of the totals; the other lines still count. Test in Task 5.
5. A cart line whose `savings` entry has a `clipIds` list or text holding account-like data → only `clipped: true/false` and sanitized text reach the server. Test in Task 2.

---

## File structure

```
packages/shared/src/
  domain/      Coupon.ts (Coupon, ClipResult), Cart.ts (+ CouponSaving on CartLine)
  parsers/     couponProgram.ts, couponsFromGallery.ts, couponsFromOffersData.ts, cartSavings.ts, cartFromReply.ts, cartReply.ts
  operations/  AccountContext.ts (+ couponClient), OperationRuntime.ts (+ pace), j4uHeaders.ts,
               CouponsOperation.ts, ProductCouponsOperation.ts, ClipOperation.ts, clipOne.ts
  guard/       denyPatterns.ts (+ j4u rule)
  bridge/      messages.ts (+ coupons, product-coupons, clip)
packages/extension/src/content/  couponClientFromPage.ts, AccountContextLoader.ts, ContentRuntime.ts, entry.ts
packages/server/src/
  tools/       formatCoupon.ts, ListCouponsTool.ts, ClipCouponsTool.ts, couponValue.ts, estimateOrder.ts,
               formatEstimate.ts, EstimateOrderTool.ts, formatCart.ts, createToolRegistry.ts
  prompts/     Prompt.ts, PlanMyOrderPrompt.ts
  mcp/         McpServerAdapter.ts (+ prompts)
tests/fixtures/starmarket/  coupons-gallery.json (re-recorded), products-by-bpn-offers.json, clip-refused.json,
                            cart-coupons.json, page-config.html
```

---

### Task 1: Record the replies with the author (throwaway)

**Files:** `spike/` (gitignored, exists from the design check; deleted at the end). Modify: `docs/api-notes.md`. Create the fixtures listed above.

- [ ] **Step 1:** Extend `spike/spike-page.js` so it saves raw replies into `window.__spikeReplies` (never a file): the coupon list, `products-by-bpn?bpn=<a>,<b>&...` with the page's offer flag (two products, one with a coupon), and the cart. Log the inline `<script>` text around `datapowerConfig` with the values masked (key names and structure only), plus the gallery request's `X-SWY-APPLICATION-TYPE` and `X-SWY_VERSION` values (public).
- [ ] **Step 2:** The author reloads the spike, adds an item that has an **unclipped** clippable coupon to the cart, opens the cart and coupons pages, and runs `copy(JSON.stringify(__spikeReplies))`. They save the replies as JSON. Then they run `__spikeClipFromSources("<an id>", { type: "XX" })`, which the store refuses, and save that reply too.
- [ ] **Step 3:** `npx tsx scripts/scrub.ts <in> tests/fixtures/starmarket/<name>` for each file. Trim the gallery to about 12 offers covering `MF`, `SC`, `PD`, clipped and unclipped. Write `page-config.html`, a minimal page with the masked config script and fake values. Read every file by hand for store number, ZIP, customer ID, UUID, `clipId`, names. Replace any left.
- [ ] **Step 4:** Record in `docs/api-notes.md` → "Coupons and deals": gallery headers and query, the batch call and whether it returns `offersData`, clip headers (from the spec's live-check notes) and `itemType` = program, the refusal shape and `EMJOC4007E`, cart `savings[]` fields, and whether an unclipped clippable coupon appears there. Delete `spike/`. If the batch reply has no offers and `pdpdata` is the fallback, note it and adjust Task 3. If the config isn't in an inline script after all, **stop and check in with the author**.
- [ ] **Step 5:** Commit `docs: record coupon list, batch offers, clip refusal and cart savings`.

### Task 2: Coupon model, parsers, cart savings, guard rule

**Files:**

- Create: `packages/shared/src/domain/Coupon.ts`, `parsers/{couponProgram,couponsFromGallery,couponsFromOffersData,cartSavings}.ts`
- Modify: `domain/Cart.ts`, `parsers/cartReply.ts` (read `savings`), `parsers/cartFromReply.ts`, `guard/denyPatterns.ts`, `index.ts`
- Test: `tests/shared/coupons.test.ts`, `tests/shared/cartFromReply.test.ts`, `tests/shared/RequestGuard.test.ts`

**Interfaces:**

- Produces:
  - `CouponSchema = z.strictObject({ id: z.string(), name: z.string(), description: z.string(), value: z.string().nullable(), program: z.enum(["manufacturer", "store", "for-u"]), clipped: z.boolean(), endsOn: z.string().nullable() /* YYYY-MM-DD */, minQuantity: z.number().nullable(), productIds: z.array(z.string()) })`, `type Coupon`.
  - `ClipResultSchema = z.strictObject({ couponId: z.string(), outcome: z.enum(["clipped", "already-clipped", "refused", "not-in-cart"]), reason: z.string().optional() })`, `type ClipResult`.
  - `couponProgram(pgm: unknown): Coupon["program"] | null` (`MF`→manufacturer, `SC`→store, `PD`→for-u, else null), and `sitePgm(program): "MF" | "SC" | "PD"`.
  - `couponsFromGallery(raw: unknown): Coupon[]` reads `response.companionGalleryOffer`. `value` = `offerPrice`, `clipped` = `status === "C"`, `productIds: []`, and offers with an unknown program are skipped. A missing block → `ApiChangedError("coupons")`.
  - `couponsFromOffersData(offersData, upcToProductId: Map<string, string>): Coupon[]` merges an offer seen on several UPCs into one coupon with all its product IDs. `value` = `ecomDescription ?? forUDescription`, `clipped` = `clipId` present, `minQuantity` = `minPurchaseQty`.
  - `CouponSavingSchema = z.strictObject({ couponId: z.string(), kind: z.enum(["coupon", "promotion"]), text: z.string(), amount: z.number(), clipped: z.boolean() })`. `CartLineSchema` gains `savings: z.array(CouponSavingSchema)`.
  - `cartSavings(items: unknown): CouponSaving[]` (`cartSavings.ts`): `kind` comes from `couponProgram(programCode)`, `text` = `displayOfferTxt || discountMessage` (sanitized with the cart's `MAY_HOLD_ACCOUNT_DATA` rule → `""`), `amount` = `discountAmount`, and `clipped` = `clipIds` has an entry other than `"Once Per Offer"`.
  - Deny: `/\/j4u\/(?!api\/offers\/clip$)/i` in `DENY_PATTERNS`.
- [ ] **Step 1: Failing tests.** `couponsFromGallery(coupons-gallery.json)`: every program maps, clipped ones say so, `endsOn` is a date string, `JSON.stringify` has no `clipId`. `{}` → `ApiChangedError`. `couponsFromOffersData` on `search-offers-data.json`: bananas → coupon `82541567` program `for-u`, value `"$0.49 per lb."`, clipped `true`, `productIds` = the banana product ID. An offer on two UPCs → one coupon with two product IDs. `cartFromReply(cart-coupons.json)` has a line with a `coupon` saving and a `promotion` saving, and serialized output contains no clip ID. A `savings` entry whose `clipIds` holds `"1151476594324"` and whose text contains `"55512345678"` → `clipped: true`, `text: ""` (Review Focus 5). Old cart fixtures without `savings` → `savings: []`. Guard: allows `POST /abs/pub/web/j4u/api/offers/clip` and `GET /abs/pub/xapi/offers/companiongalleryoffer`. Blocks `POST /abs/pub/web/j4u/api/offers/unclip`, `GET /abs/pub/web/j4u/api/offers/clip/all`, `POST /abs/pub/web/j4u/api/bulkclip`.
- [ ] **Step 2:** `npx vitest run tests/shared/coupons.test.ts tests/shared/cartFromReply.test.ts tests/shared/RequestGuard.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command → PASS; `npm run lint && npm run typecheck`.
- [ ] **Step 5:** Commit `feat(shared): coupon model, coupon and cart-savings parsers, j4u guard rule`.

### Task 3: Coupon operations and the clip

**Files:**

- Create: `packages/shared/src/operations/{j4uHeaders,CouponsOperation,ProductCouponsOperation,ClipOperation,clipOne}.ts`, `packages/extension/src/content/couponClientFromPage.ts`
- Modify: `operations/AccountContext.ts` (+ `couponClient: { id: string; secret: string } | null`), `operations/OperationRuntime.ts` (+ `pace(): Promise<void>`), `bridge/messages.ts`, `index.ts`, `extension/src/content/{AccountContextLoader,ContentRuntime,entry}.ts`, `tests/fakes/{accountContext,FakeRuntime,FakePageFetcher}.ts`
- Test: `tests/shared/couponOperations.test.ts`, `tests/extension/AccountContextLoader.test.ts`, `tests/extension/ContentMain.test.ts`

**Interfaces:**

- Consumes: Task 2 parsers and schemas; `cartRequest`, `sendCartRequest`, `cartEntries`; `DirectOperation`.
- Produces:
  - `OperationNameSchema` gains `"coupons" | "product-coupons" | "clip"`.
  - `OperationRuntime.pace(): Promise<void>`. `ContentRuntime` implements it with its own `RateLimiter(1000)`, separate from the per-request limiter. `FakeRuntime.pace` counts calls.
  - `couponClientFromPage(scripts: string[]): { id; secret } | null` reads `datapowerConfig`'s `clientId` / `clientSecret` from inline script text (shape from Task 1). `AccountContextLoader` takes a `() => string[]` in its constructor; `entry.ts` passes `[...document.scripts].filter(s => !s.src).map(s => s.textContent ?? "")`.
  - `j4uHeaders(ctx: AccountContext, kind: "list" | "clip"): Record<string, string>`. Both kinds send `X-SWY_API_KEY: emjou`, `X-SWY_VERSION` and `X-SWY_BANNER: ctx.banner.id`. `list` adds `Authorization: Bearer <shopToken>` and `X-SWY-APPLICATION-TYPE` (Task 1). `clip` adds `X-IBM-Client-Id`, `X-IBM-Client-Secret` and `X-swyConsumerDirectoryPro: <shopToken>`, and throws `ApiChangedError("clip")` when `ctx.couponClient` is null (Review Focus 3).
  - `CouponsOperation extends DirectOperation<{ query?: string }, Coupon[]>` (`"coupons"`): `GET /abs/pub/xapi/offers/companiongalleryoffer?storeId=…&rand=<Date.now()>&includeRedmBonusPathFPOffers=…`. It filters by `query` (case-insensitive, on name, description and value), with no query → all.
  - `ProductCouponsOperation extends DirectOperation<{ productIds: string[] /* 1–30, digits */ }, { products: Product[]; coupons: Coupon[] }>` (`"product-coupons"`): the batch call from Task 1, parsed with `productsFrom` and `couponsFromOffersData`.
  - `ClipOperation implements Operation<{ couponIds: string[] /* 1–10, digits, unique */ }, ClipResult[]>` (`"clip"`) runs these steps:
    1. Read the cart, then fetch `product-coupons` for its product IDs, in batches of 30.
    2. Fetch the coupon list for each coupon's program and clipped state.
    3. Go through each coupon in order: not linked to a cart product → `not-in-cart`; already clipped in the list → `already-clipped`; otherwise `await runtime.pace()` and `clipOne`.
  - `clipOne(deps, ctx, coupon: Coupon): Promise<ClipResult>` sends `POST /abs/pub/web/j4u/api/offers/clip?storeId=…` with body `{ items: [{ clipType: "C", itemId, itemType }, { clipType: "L", itemId, itemType }] }`, where `itemType = sitePgm(coupon.program)`. Every item `status === 1` → `clipped`; `errorCd === "EMJOC4007E"` → `already-clipped`; any other `status: 0` → `refused` with sanitized `errorMsg`; 401/403 → `NotLoggedInError`; a reply in another shape → `ApiChangedError("clip")`.
- [ ] **Step 1: Failing tests** (`FakeRuntime` with ordered replies):
  - `coupons` builds the gallery URL on the store's host with `storeId=9001` and the `Authorization` header, and returns parsed coupons; `query: "sargento"` filters.
  - `product-coupons` returns products plus coupons with `productIds`.
  - `clip`, given a cart with product A (linked to coupon X, unclipped) and coupon Y that's linked to nothing in the cart: the result is `[{X, clipped}, {Y, not-in-cart}]`, exactly one clip POST is sent, its body `itemType` equals X's program, and `pace` is called once (Review Focus 1).
  - A coupon clipped in the list → `already-clipped` with no POST. A store reply with `EMJOC4007E` → `already-clipped` (Review Focus 2).
  - `clip-refused.json` → `refused` with a reason.
  - `couponClient: null` → `ApiChangedError("clip")` with zero fetches (Review Focus 3).
  - Params: 11 IDs, a duplicate ID, or `"abc"` all fail.
  - No serialized result contains a `FAKE_SECRETS` value or a clip ID.
  - Loader: `couponClientFromPage` reads the fake values from `page-config.html` and returns null for a page without them.
  - `ContentMain.handle({ operation: "coupons" })` → `ok: true`.
- [ ] **Step 2:** `npx vitest run tests/shared/couponOperations.test.ts tests/extension/AccountContextLoader.test.ts tests/extension/ContentMain.test.ts` → FAIL.
- [ ] **Step 3:** Implement, and register the three operations in `entry.ts`.
- [ ] **Step 4:** PASS; `npx vitest run tests/shared tests/extension`; lint; typecheck; `npm run build -w packages/extension`.
- [ ] **Step 5:** Commit `feat: coupon list, product coupons and paced clipping in the store tab`.

### Task 4: `list_coupons`, `clip_coupons`, cart savings in `get_cart`

**Files:**

- Create: `packages/server/src/tools/{formatCoupon,ListCouponsTool,ClipCouponsTool}.ts`
- Modify: `tools/formatCart.ts`, `tools/createToolRegistry.ts`
- Test: `tests/server/couponTools.test.ts`, `tests/server/cartTools.test.ts`, `tests/server/tools.test.ts`, `tests/server/readOnlyMode.test.ts`

**Interfaces:**

- Consumes: `CouponSchema`, `ClipResultSchema`, `ProductSchema`, the operation names from Task 3.
- Produces:
  - `formatCoupon(c: Coupon): string`: `"{name}: {value ?? description} · {program label} · {clipped|not clipped}{ · min {n}}{ · ends {date}}{ · for {productIds}} [coupon {id}]"`.
  - `ListCouponsTool` (`list_coupons`, `writes: false`). Input: `{ product_ids?: string[] (1–30), query?: string (1–100) }`, exactly one of the two; both or neither → `InvalidInputError`. With `product_ids` → `product-coupons`, then its `coupons`; with `query` → `coupons`. Results are validated with zod (mismatch → `ApiChangedError`). Empty → "No coupons found for …".
  - `ClipCouponsTool` (`clip_coupons`, `writes: true`). Input: `{ coupon_ids: string[] (1–10) }` → `clip`. Output: one line per result, e.g. "Clipped 66256105", "66256105 was already clipped", "The store refused 123: {reason}", "123 isn't linked to anything in the cart; add the item first". The description says to clip only coupons for items the user approved, after adding them.
  - `formatCart` adds an indented line under each line with savings: `coupon: {text} −{amount} (clipped|not clipped yet — coupon {id})`, and `promotion: {text} −{amount}`.
- [ ] **Step 1: Failing tests.**
  - The tool names are exactly the Phase 2 seven plus `list_coupons`, `clip_coupons`, `estimate_order` (the last is added in Task 5; in this task assert the first nine).
  - In read-only mode, `clip_coupons` refuses and `FakeBridge.calls` is empty, while `list_coupons` works.
  - `list_coupons` with both arguments → error and no bridge call.
  - `list_coupons { product_ids }` → bridge `product-coupons` with `{ productIds }`.
  - `clip_coupons` maps the four outcomes to their sentences.
  - A bridge reply with an extra `clipId` field → "website changed".
  - `get_cart` on `cart-coupons.json` data shows the coupon and promotion lines.
- [ ] **Step 2:** `npx vitest run tests/server/couponTools.test.ts tests/server/cartTools.test.ts tests/server/tools.test.ts tests/server/readOnlyMode.test.ts` → FAIL.
- [ ] **Step 3:** Implement. **Step 4:** PASS; lint; typecheck.
- [ ] **Step 5:** Commit `feat(server): list and clip coupons, coupon savings in the cart`.

### Task 5: `estimate_order`

**Files:**

- Create: `packages/server/src/tools/{couponValue,estimateOrder,formatEstimate,EstimateOrderTool}.ts`
- Modify: `tools/createToolRegistry.ts`
- Test: `tests/server/estimateOrder.test.ts`

**Interfaces:**

- Consumes: `product-coupons` (Task 3), `Product`, `Coupon`.
- Produces:
  - `couponValue(text: string | null): { kind: "off"; amount: number } | { kind: "each"; price: number } | { kind: "per-lb"; price: number } | null`, matching `/^\$(\d+(?:\.\d{2})?) OFF$/i`, `/^\$(\d+\.\d{2}) each$/i` and `/^\$(\d+\.\d{2}) per lb\.?$/i` (trimmed), plus any format Task 1 adds.
  - `type EstimateLine = { productId; name; quantity; regular: number; member: number; coupon: { id: string; saving: number } | null; notCounted: { id: string; why: string }[]; note: string | null }`, and `type Estimate = { lines: EstimateLine[]; missing: string[]; regularTotal; memberSavings; couponSavings; estimatedTotal }`. Money is rounded to cents at the end.
  - `estimateOrder(items: { productId: string; quantity: number }[], data: { products: Product[]; coupons: Coupon[] }, couponIds?: string[]): Estimate`:
    - `regular` = (`regularPrice ?? price`) × quantity, and `member` = `price` × quantity.
    - The coupons considered are the ones linked to the product, limited to `couponIds` when given.
    - Each coupon's saving: `off` → amount when quantity ≥ `minQuantity ?? 1`, else 0; `each` → max(0, price − each) × quantity; `per-lb` → only when the product is sold by weight, `unitPrice.unit` is lb and `averageWeightLb` is set, then max(0, unitPrice − perLb) × averageWeightLb × quantity. Otherwise the coupon is not counted, with its reason.
    - Only the best coupon counts; the rest are marked "one coupon per item".
    - Product IDs the store didn't return go in `missing`. An out-of-stock product gets the note "out of stock" and is left out of the totals (Review Focus 4).
  - `formatEstimate(e: Estimate): string` gives one line per item, the `missing` list, the totals, and this exact closing line: "Estimate from current prices and the coupons above. Store-wide promotions (like basket discounts) appear only once items are in the cart; get_cart shows the store's final totals."
  - `EstimateOrderTool` (`estimate_order`, `writes: false`). Input: `{ items: [{ product_id, quantity: int 1–99 }] (1–30, unique ids), coupon_ids?: string[] }` → `product-coupons`, then `estimateOrder`.
- [ ] **Step 1: Failing tests.**
  - `couponValue`: `"$5.00 OFF"`, `"$2.49 each"`, `"$0.49 per lb."` parse; `"Earn 4X Points"`, `"10% off"` and `null` → null.
  - Cheese at $3.49 (regular $3.99) × 2 with a `$2.49 each` coupon → regular 7.98, member savings 1.00, coupon 2.00, estimated 4.98.
  - `$5.00 OFF` with min 3 at quantity 2 → not counted, reason "needs 3".
  - Two countable coupons → the bigger counts, the other is marked "one coupon per item".
  - Unknown ID → in `missing`, other lines are totaled.
  - Out-of-stock → note, excluded.
  - A per-lb coupon on a non-weight product → not counted.
  - The formatted text ends with the closing line.
- [ ] **Step 2:** `npx vitest run tests/server/estimateOrder.test.ts tests/server/tools.test.ts` → FAIL.
- [ ] **Step 3:** Implement. **Step 4:** PASS; lint; typecheck.
- [ ] **Step 5:** Commit `feat(server): estimate an order's cost before adding it`.

### Task 6: `plan_my_order` prompt

**Files:**

- Create: `packages/server/src/prompts/{Prompt,PlanMyOrderPrompt}.ts`
- Modify: `mcp/McpServerAdapter.ts` (constructor takes `prompts: Prompt[]`; registers each with `server.registerPrompt`), `main.ts`
- Test: `tests/server/PlanMyOrderPrompt.test.ts`, `tests/server/McpServerAdapter.test.ts`

**Interfaces:**

- Produces:
  - `interface Prompt { readonly name: string; readonly description: string; readonly args: z.ZodRawShape; render(args: Record<string, string | undefined>): string }`.
  - `PlanMyOrderPrompt` (`plan_my_order`). Args are all strings, as MCP prompt arguments are: `list_or_meal` (required), `lasts` (required, e.g. "one week"), `household_size` (required), `budget` (optional). `render` returns one user message that tells Claude, in order:
    1. Confirm the timeline, household size and budget.
    2. Turn the list or meals into ingredients with quantities for that time span.
    3. Call `get_cart` first, and treat what's already in it as owned.
    4. `search_products` per ingredient and pick by unit price, in stock.
    5. `list_coupons` with the chosen product IDs; prefer products whose coupon makes them cheaper.
    6. `estimate_order` and show the proposed cart with the breakdown (regular, member savings, coupon savings, estimated total, and what's not counted); flag a budget overrun.
    7. **Wait for the user's yes.**
    8. `add_to_cart` for each item.
    9. `clip_coupons` for the coupons that match the added items.
    10. `get_cart`, then present the store's final numbers, and note it never checks out: the user reviews and checks out on the site.
- [ ] **Step 1: Failing tests:** the rendered text contains the arguments, names every tool in the order above, contains "wait for the user's yes" and "never checks out", and omits the budget line when no budget is given. The adapter test checks that a connected client's `listPrompts` includes `plan_my_order` and `getPrompt` returns the text.
- [ ] **Step 2:** `npx vitest run tests/server/PlanMyOrderPrompt.test.ts tests/server/McpServerAdapter.test.ts` → FAIL.
- [ ] **Step 3:** Implement. **Step 4:** PASS; lint; typecheck; `npm run build`.
- [ ] **Step 5:** Commit `feat(server): plan_my_order prompt`.

### Task 7: Docs, PR, smoke test with the author

**Files:** `README.md` (tools table, prompt, "Coming next"), `docs/PRIVACY.md` (coupon data Claude sees; what stays in the extension), `docs/ARCHITECTURE.md` (clip flow, pacing, prompts), `docs/ADDING-A-TOOL.md` (prompts; `runtime.pace()` for multi-request operations), `docs/api-notes.md` (fixtures list)

- [ ] **Step 1:** Update the docs above.
- [ ] **Step 2:** `npm run lint && npm run typecheck && npm run format:check` and the changed test files. Push. Open a PR into `main` titled "Phase 3: coupons, estimate and plan_my_order". Watch it with `gh run watch <id> --exit-status` in the background; fix and push until it's green.
- [ ] **Step 3:** Manual smoke test with the author: build, reload the extension, and restart Claude Code on the local build. In Claude Code, run `plan_my_order` for a small meal, checking that it stops at the proposal and waits. Then say yes and watch the items get added. Coupons clip about one per second. Ask it to clip a coupon for an item that isn't in the cart, which should be refused. Check that `get_cart` shows the clipped coupon savings, and that `STORE_MCP_READ_ONLY=1` refuses `clip_coupons`.
- [ ] **Step 4:** Check in with the author to close Phase 3. Remove the worktree once the PR's checks pass.
