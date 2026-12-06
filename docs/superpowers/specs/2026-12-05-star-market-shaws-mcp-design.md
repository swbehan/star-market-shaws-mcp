# Star Market & Shaw's cart MCP: design

Date: 2026-12-05
Status: draft, awaiting approval

## Intent

An open-source MCP server that lets Claude Code search Star Market and Shaw's, pick
products for a grocery list or a meal, clip the matching digital coupons, and put the
items in the user's online cart. It never buys anything. The user reviews the cart on
the store's site and checks out themselves (Drive Up & Go, delivery), or just uses the
cart as a shopping list in the store.

Why: grocery runs take planning (what to buy, how much, which deals apply). The author
wants to hand Claude a list or a meal plus a timeline ("this needs to last a week") and
get back a filled cart and a cost breakdown that saves as much money as possible. The
project goes on GitHub so others can use it, so setup must be easy and the privacy
story must be clear enough that people trust it.

## Goals

- Search products at the user's chosen store with regular price, member (club) price,
  unit price, size, and availability.
- Find digital coupons and personalized "for U" deals that apply to products.
- Clip the coupons that match items being added to the cart.
- Add, view, change quantity of, and remove cart items.
- Support Star Market and Shaw's (same Albertsons platform; one setting picks the banner).
- Ship a "plan my order" MCP prompt that walks Claude through: timeline and household
  size → ingredients (including meal-based suggestions) → product choices by unit
  price → deals and coupons → cart → cost breakdown (regular, member, coupon savings,
  final estimated total).
- Easy install for Claude Code users comfortable in a terminal.

## Non-goals (v1)

- Claude desktop app extension, phone app, claude.ai web. (Local-only; desktop
  extension may come later.)
- A hosted/remote server or a separate frontend app (later, maybe).
- Other Albertsons banners (Safeway, Acme, etc.), though the code should not make
  them hard to add.
- A "clip all coupons" tool. Considered and dropped: bulk clipping looks bot-like.
- Choosing pickup/delivery slots or anything on the checkout path.

## Anti-goals (failure even if it "works")

- **Any way to place an order.** No checkout tool, and a request-layer guard that
  refuses checkout/payment/order-submit endpoints, so a future contributor can't add one
  by accident.
- **Passwords in the chat.** The user's password never passes through Claude or any
  tool argument.
- **Collecting personal info it doesn't need.** No home address, payment data, phone,
  or order history stored or logged. The store is chosen by store number or ZIP code.
- **Silent wrong results.** If the site's internal API changes or blocks a call, tools
  return a clear error ("search endpoint changed, please update/report"), never a
  guessed or empty-but-successful answer.
- Behavior that gets users' accounts flagged: bursts of requests, bulk actions.

## Constraints

- No official Albertsons/Star Market shopper API exists. The server uses the same
  internal JSON calls starmarket.com / shaws.com make from the browser. These can change
  without notice and automation likely conflicts with the sites' terms; the README says
  so plainly, along with "not affiliated with Albertsons."
- Local stdio MCP server only (Claude Code), plus a Chrome extension in the user's own
  browser. Nothing is sent anywhere except the store's own site.
- **The sites sit behind Imperva bot protection** (found in Phase 0, 2026-12-05): a
  script-controlled Chrome was blocked with "Error 15" during sign-in. We do not evade
  bot protection (no stealth plugins, spoofed fingerprints, or copied cookies replayed
  from Node). All site calls are made from the user's real, logged-in browser.
- Author's laptop is memory-constrained; nothing heavy runs at rest.

## Approaches considered

- **A. Local server using the site's internal JSON calls (chosen).** TypeScript MCP
  server; a real browser only for the one-time login; everything else via HTTP with the
  saved session. Fast, light, private. Trade-off: must be updated when Albertsons changes
  its internal API.
- **B. Local server driving the website with a hidden browser.** Somewhat more
  resilient to bot detection, but slow (seconds per item), memory-heavy, and breaks on
  page layout changes.
- **C. Hosted remote server.** Would work on phone/web, but would hold every user's
  logged-in store session on someone's server; conflicts with the privacy goal and costs
  money to run. Deferred until a frontend app exists.

- **D. Chrome extension bridge (chosen after Phase 0).** A Manifest V3 extension in the
  user's normal Chrome makes the site's own data calls from inside a starmarket.com /
  shaws.com tab, with the user's normal login. The MCP server talks to it over a local
  connection. Keeps A's speed and code-enforced guarantees without automating a browser.
  Trade-off: users install an extension; Albertsons could still object under its terms.
- **E. Claude in Chrome plus a planning skill.** Almost no code, but slow and "never buy"
  would be an instruction, not a code-enforced block. Not chosen; mentioned in the README
  as an alternative.

A was picked first, then blocked by Imperva at sign-in during Phase 0. The author chose
D. Claude Code only in v1.

## Decided design

### Browser bridge and login

- The user logs in to starmarket.com / shaws.com in their own Chrome, as usual. The
  project never sees or stores a password, cookie, or token.
- The extension's content script runs on the banner's pages and performs direct site
  calls (product details, coupons, cart) with `fetch` from the page (same origin, the
  user's own session). Cart calls add the page's own login token (`SWY_SHOP_TOKEN` from
  `userinfo`), which never leaves the extension.
- Search is different (decided with author after the Phase 1 spike): the site checks a
  `request-id` computed by its own page code, and we don't reproduce it. The extension
  keeps one background tab of its own, loads the site's search results page there, and
  reads the reply to the page's own search request. A few seconds per search; nothing
  for the user to do.
- If no store tab is open, the extension opens its own in the background.
- The MCP server and extension connect over a WebSocket on `127.0.0.1`. The server
  accepts only connections whose `Origin` is the extension's fixed ID
  (`chrome-extension://<id>`, pinned with the manifest `key`) and that present a pairing
  token. (Builder may use Chrome native messaging instead if it proves simpler; the
  security bar is the same: only our extension can connect.)
- The pairing token is created on first run, stored in the config dir (mode 600), and
  pasted once into the extension's popup by the user. (Builder's call; recheck with the
  author if a smoother pairing appears.)
- A `connection_status` MCP tool reports: extension connected or not, store tab found,
  logged in or not, banner. Its messages tell Claude what the user should do (install or
  pair the extension, open the site, log in).

### Cart behavior (decided with author)

- Claude proposes first: the `plan_my_order` prompt makes Claude show the proposed cart
  and cost breakdown and wait for the user's yes before calling `add_to_cart` or
  `clip_coupons`.
- Claude can read the whole cart, including items the user added, to avoid duplicates
  and include them in the breakdown. It changes or removes items it did not add only
  when the user asks. The server records which product IDs it added (local file, next
  to the config) so tools and the breakdown can tell the two apart.
- `clip_coupons` is enforced in code: it refuses coupon IDs not linked to a product in
  the cart or being added in the same call.

### Trust features for people who don't know the author

- Read-only mode (`STORE_MCP_READ_ONLY=1`): search, deals and cart viewing work; every
  write (cart changes, clipping) is refused. Lets cautious users try it first.
- No telemetry, no network calls except to the chosen store's own domains (enforced by
  the guarded HTTP client's host allowlist).
- README "What this can and can't do" section near the top, plus exactly what the
  extension can access (only the two store sites) and what the config dir holds.
- npm releases published from GitHub Actions with provenance, so the published package
  is traceably built from the public source.
- Small, readable codebase: the guard and the tool list are easy to audit.

### Store and banner (decided with author after Phase 0)

- The tool uses the store already chosen on the user's account (their Drive Up & Go or
  delivery store). Changing the store on the site writes the account's preferred store,
  so the tool never does it; to switch stores, the user changes it on the site. No
  `find_stores` / `set_store` tools in v1.
- Banner (`starmarket` | `shaws`) comes from which store site tab the extension uses.

### What leaves the browser (privacy rule)

Only what Claude needs to plan the order crosses from the extension to the MCP server:
products, prices, coupons/deals, cart lines and totals, and the store's public name and
town. The account's customer and household IDs, ZIP code, address, name, email, tokens,
order history and payment details stay inside the extension; it fills them into site
calls itself. The server checks every message it receives against a zod schema that
has no fields for those. `docs/PRIVACY.md` lists exactly what Claude sees.

Fixtures and docs committed to the repo contain no personal data and no real store
identifiers (store IDs, nearby ZIP codes and store page links are replaced with fakes).

### MCP tools (v1)

- `connection_status` (extension connected, store tab, logged in, banner, store name)
- `search_products(query, limit?)` → name, product ID, size, regular price, member
  price, unit price, in stock, any attached deal/coupon IDs
- `get_product(product_id)`
- `list_coupons(product_ids? | query?)` → available coupons/for U deals, clipped or not,
  terms (min quantity, expiry)
- `clip_coupons(coupon_ids)` → only for coupons tied to products being added; paced
  (about one request per second)
- `get_cart`, `add_to_cart(product_id, quantity)`, `update_cart_item(product_id,
quantity)`, `remove_from_cart(product_id)`
- No checkout, slot, payment, or order tools.

### MCP prompt

- `plan_my_order`: arguments for the list or meal, how long it must last, household
  size, optional budget. Encodes the planning steps listed in Goals, including
  "always clip matching coupons" and ending with the cost breakdown.

### Safety guard

- Endpoints are defined once in shared code used by both the server and the extension.
  Both sides check every call against the registered endpoints and the banner's hosts,
  and both refuse any checkout/order/payment/slot path. The extension's manifest grants
  host access only to the store sites. Covered by tests on both sides.
- Simple rate limit for all calls (in the extension, since it makes them).

### Tech

- TypeScript throughout, npm workspaces: `packages/shared` (banners, endpoints, guard,
  errors, schemas), `packages/server` (MCP server, tools, bridge, CLI), `packages/extension`
  (MV3 extension). Official MCP TypeScript SDK, zod, `ws`, Vitest. No Playwright.
- v1 extension install: "Load unpacked" from a folder the CLI prints
  (`npx star-market-shaws-mcp extension`). Chrome Web Store listing is a later phase.
- Published to npm; Claude Code install is one `claude mcp add` line in the README.
- Tests run against recorded, scrubbed responses; no test hits the live site in CI.
- GitHub Actions: lint, typecheck, format, tests, build.

## Code structure and conventions (decided with author)

The author reads code through object-oriented design: small, encapsulated classes with
clear boundaries. Extension must mean adding a file, not editing a large one.

- One class per file, about 100 lines per file. Folders by responsibility, each with an
  interface and its implementations: `banners/` (Banner, AlbertsonsBanner, StarMarketBanner,
  ShawsBanner), `tools/` (Tool, ToolRegistry, one class per MCP tool), `endpoints/`
  (Endpoint base: request, response schema, parsing; one class per site call), `http/`
  (StoreClient, RequestGuard, RateLimiter), `bridge/` (BridgeServer, BridgeClient, message types),
  `errors/` (StoreMcpError base with `userMessage()`, one subclass per error), `cli/`
  (Command interface, one class per command), `config/` (ConfigStore).
- Dependencies are passed in through constructors; no module-level singletons.
- Polymorphism over `switch`/`if` chains (errors render their own message, tools
  describe themselves).
- The request guard allows only endpoints registered as `Endpoint` classes; no
  checkout-path endpoint can be registered.
- Classes only where something varies; small helpers stay plain functions.
- Comments: brief TSDoc on public interfaces (contract and why); no narrating comments.
- Enforced by ESLint in CI: `max-classes-per-file: 1`, `max-lines` 150,
  `max-lines-per-function` 40, `max-depth` 3, `complexity` 10, no default exports.
- Docs modeled on the author's Stewart project: `README.md` (quickstart, can/can't,
  privacy), `AGENTS.md` (these rules), `docs/ARCHITECTURE.md`, `docs/ADDING-A-TOOL.md`,
  `docs/ADDING-A-STORE.md`, `docs/PRIVACY.md`, `docs/CONTRIBUTING.md`. Plain npm
  scripts, no mise.

## Phases (each ends with a check-in with the author)

0. **Recon.** Done once by the author in their normal Chrome with DevTools' network
   recorder (after logging in, so sign-in is never captured), on Star Market then
   Shaw's. Write findings to `docs/api-notes.md` (no personal data) and keep scrubbed
   fixtures. Confirm the banners share endpoints and whether choosing a store writes to
   the account or reprices/clears the cart.
1. **Foundation.** Workspaces scaffold, shared banners/endpoints/guard, extension that
   connects and runs a read-only call in the store tab, server bridge, `connection_status`,
   `search_products`, `get_product`. Read-only.
2. **Cart.** Cart tools; checkout guard tests.
3. **Savings.** Coupon tools, pacing, `plan_my_order` prompt, cost breakdown.
4. **Release.** README (install, privacy, ToS caveat, not-affiliated note), CI,
   npm publish, contributing notes. Also the follow-ups carried over from Phase 2:
   - **Server outlives its client.** The server keeps running after its stdin closes,
     so a server whose client died holds port 47823, and new sessions get "Another
     Claude Code session…". Exit when stdin closes (and stop the bridge).
   - **Shaw's cart not checked live.** It is expected to match Star Market
     (`docs/api-notes.md`); confirm the cart read, add, update and remove on shaws.com.
   - **`user_asked` is checked per product, not per store.** If Claude added a product at
     Star Market, it can change the user's own line for the same product at Shaw's
     without asking. Check the record for the cart's banner instead.
   - **The same product on two cart lines** (for example in two site carts): only the
     first line is changed, and remove may then report "still in your cart". Handle
     every line, or report the duplicate clearly.
   - **Error wording.** "Isn't in your cart" reaches Claude as "Invalid input: …", and a
     product that is neither in the cart nor added by Claude gets the "ask the user"
     message. Check the cart first and say plainly that it isn't there.
   - **Per-pound line with no weight.** It loses its sold-by-weight marker in
     `formatCart`. Show "(sold by weight)" whenever `soldByWeight` is true.
   - **Unknown store key in `added-items.json`.** One makes the whole record count as
     empty, and the next save drops it. Keep entries for known banners and ignore the
     rest.
   - **Read-only switch.** Only `STORE_MCP_READ_ONLY=1` turns it on; `true` is ignored
     without a word. Accept `1`/`true`, and warn on any other value.

## Phase 3 decisions (savings)

Settled with the author on 2026-12-05 after a live check in their logged-in Chrome
(details in `docs/api-notes.md` → "Coupons and deals").

### What the live check found

- **Clipping works as a direct call from the store tab**, like the cart. The extension
  builds every header itself: `X-IBM-Client-Id` / `X-IBM-Client-Secret` come from the
  page's public config (the same for every visitor). The extension's page script reads it
  from `window.SWY.CONFIGSERVICE.datapowerConfig` and hands it to the content script over
  `postMessage`, with a 2 s timeout. It is not parsed from the page HTML: the live check
  found no inline script that names it. `X-swyConsumerDirectoryPro` is the
  `SWY_SHOP_TOKEN` from `userinfo`, which the extension already reads.
  `X-SWY_API_KEY: emjou`, `X-SWY_VERSION` and `X-SWY_BANNER` are fixed values. The page
  also sends `SWY_SSO_TOKEN` and a correlation ID, but the clip works without them.
- **The clip's `itemType` must be the coupon's program** (`MF` manufacturer, `SC` store,
  `PD` personalized "for U"), from the coupon list. A wrong type is refused.
  The code uses the coupon list's program, and falls back to the program of the
  product-linked coupon when the list doesn't have it.
- **Clip refusals come back as HTTP 200** with `status: 0` and `errorCd` / `errorMsg` per
  item. `EMJOC4007E` means "already clipped".
- **The coupon list (about 380 offers: 181 MF, 167 SC, 32 PD) doesn't say which products
  a coupon covers.** That link comes from product data (`offersData` in search and
  product replies) and from cart lines.
- **The cart already applies clipped coupons.** Each cart line has `savings[]` (offer ID,
  program, amount, `isClippable`, `clipIds`). The cart's totals include clipped coupons,
  member prices and store-wide promotions such as "10% Off Basket".

### Approaches considered for clipping

1. **Direct call from the store tab (chosen).** Same guard, pacing and test style as the
   cart. Proven by the live check.
2. Have the page's own code send the clip. It copies nothing, but it is tied to the site's
   code and harder to test. Not needed.
3. Press the "Clip" button on the site's coupon page in a background tab. Slow, breaks
   with the layout, and drifts toward driving the website. Rejected.

### Approaches considered for the cost breakdown (author chose A)

- **A. A server tool estimates in code before the user's yes; the store's cart totals are
  the final numbers after adding (chosen).** Coupons whose value can't be read exactly
  are listed as "not counted", never guessed.
- B. Claude does the arithmetic from the prompt. Unchecked and error-prone.
- C. No estimate; add first and show the store's totals. Breaks "propose first".

### Design

- **`list_coupons(product_ids? | query?)`**: coupons and "for U" deals at the user's
  store. With `product_ids`, only the coupons linked to those products. With `query`,
  matched on name, brand, description and category. Each coupon shows ID, name,
  description, value text, program (manufacturer, store, for U), clipped or not, end
  date, minimum quantity, and (with `product_ids`) the product IDs it applies to.
- **`clip_coupons(coupon_ids)`** (`writes: true`, so off in read-only mode): clips only
  coupons linked to a product already in the cart. Claude adds items first, then clips.
  This replaces the spec's "or being added in the same call", which would need one tool
  to do both. At most 10 coupon IDs per call, paced at about one clip per second by the
  extension's rate limiter. It reports each coupon as clipped, already clipped, refused
  (with the store's message), or not linked to a cart item.
- **`estimate_order(items: [{ product_id, quantity }], coupon_ids?)`**: the proposal's
  breakdown, computed in code from the products' current prices and the coupons' terms.
  It gives the regular total, member savings, coupon savings and the estimated total,
  per line and overall. Per-pound items use the average weight and say so. It counts a
  coupon only when its value can be read exactly ("$X OFF", "$X.XX each", with the
  minimum quantity met). It lists the rest as "not counted", and adds that store-wide
  promotions are applied by the store once the items are in the cart.
- **`get_cart`** shows each line's coupon and promotion savings from `savings[]`, and
  flags clippable coupons that aren't clipped yet. Its totals stay the store's own.
- **`plan_my_order` prompt** (arguments: the list or meal, how long it must last,
  household size, optional budget). Steps: work out quantities for the time span and
  household → search and choose by unit price → `list_coupons` for the chosen products
  → `estimate_order` → show the proposed cart and breakdown and wait for the user's yes
  → `add_to_cart` → `clip_coupons` for the matching coupons → `get_cart` and present the
  store's final breakdown (regular, member savings, coupon savings, estimated total).
- **Privacy:** coupon ID, text, value, program, dates and clipped/not cross to the
  server. `clipId`s (account-specific), the client ID and secret, and the token stay in
  the extension. Coupon and cart schemas are strict.
- **Guard:** the clip endpoint is registered as allowed. Nothing else under `j4u` is
  (no unclip, no bulk clip).
- **Phase 2 follow-ups** stay in Phase 4.

### Left to the builder (Phase 3)

- How `list_coupons` and `clip_coupons` get product-to-coupon links for cart items
  (product replies' `offersData`, the cart's `savings[]`, or both). Record a cart reply
  with an unclipped clippable coupon to see whether `savings[]` lists it.
- The exact coupon value formats `estimate_order` can read, from recorded offers.
- Fixtures to record: the coupon list with all three programs, a clip refusal, a cart
  with coupon savings. All scrubbed, with no store number or account IDs.

## Left to the builder

- Exact endpoint shapes and auth headers (from Phase 0).
- Package/file layout, schema library (e.g. zod), error type design.
- Exact rate-limit numbers within "about one per second" for clipping.
- Whether login uses installed Chrome or bundled Chromium, based on what works.
