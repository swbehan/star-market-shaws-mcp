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
- Local stdio MCP server only (Claude Code). Runs on the user's machine; nothing is sent
  anywhere except the store's own site.
- Author's laptop is memory-constrained and often runs other heavy jobs; the server
  should be light at rest (no browser running except during login).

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

Picked A, for Claude Code only in v1. If a specific action (e.g. clip or add-to-cart)
turns out to be blocked over plain HTTP, fall back to the browser for that action only.

## Decided design

### Login and session

- Stores what the browser itself keeps to stay logged in (including a refresh token if
  the site uses one), nothing more; the README states this.
- `npx star-market-shaws-mcp login` (terminal command) opens a visible browser window
  on the chosen store's sign-in page. The user logs in normally (including any 2FA). The
  tool saves only the session cookies/tokens it needs to a local file, then closes the
  browser.
- Session file lives in the user's config dir (e.g. `~/.config/star-market-shaws-mcp/`),
  file mode 600, never logged.
- A `login_status` MCP tool reports whether the session is valid; when it isn't, the
  tool's message tells Claude to ask the user to run the login command. The server never
  accepts credentials as tool arguments.
- `logout` command deletes the session file.

### Cart behavior (decided with author)

- Claude proposes first: the `plan_my_order` prompt makes Claude show the proposed cart
  and cost breakdown and wait for the user's yes before calling `add_to_cart` or
  `clip_coupons`.
- Claude can read the whole cart, including items the user added, to avoid duplicates
  and include them in the breakdown. It changes or removes items it did not add only
  when the user asks. The server records which product IDs it added (local file, next
  to the session) so tools and the breakdown can tell the two apart.
- `clip_coupons` is enforced in code: it refuses coupon IDs not linked to a product in
  the cart or being added in the same call.

### Trust features for people who don't know the author

- Read-only mode (`STORE_MCP_READ_ONLY=1`): search, deals and cart viewing work; every
  write (cart changes, clipping) is refused. Lets cautious users try it first.
- No telemetry, no network calls except to the chosen store's own domains (enforced by
  the guarded HTTP client's host allowlist).
- README "What this can and can't do" section near the top, plus where the session file
  lives and how to delete it (`logout`).
- npm releases published from GitHub Actions with provenance, so the published package
  is traceably built from the public source.
- Small, readable codebase: the guard and the tool list are easy to audit.

### Store and banner

- Config (env var or config file written by a `setup` command): banner
  (`starmarket` | `shaws`) and store ID. A `find_stores` tool searches by ZIP code so the
  user can pick a store without giving an address.

Store choice is local config when the site allows it.

### MCP tools (v1)

- `login_status`
- `find_stores(zip)`, `set_store(store_id)`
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

- Every outgoing request passes through one HTTP client with an allowlist of endpoint
  patterns (search, product, store, coupon, cart). Anything else, and specifically any
  checkout/order/payment path, is refused with an error. Covered by tests.
- Simple client-side rate limit for all calls.

### Tech

- TypeScript, official MCP TypeScript SDK, Playwright (login only; prefer the user's
  installed Chrome channel to avoid a large browser download when possible), Vitest.
- Published to npm; Claude Code install is one `claude mcp add` line in the README.
- Tests run against recorded responses (fixtures) scrubbed of personal data; no test
  hits the live site in CI. A separate opt-in script exercises the live site.
- GitHub Actions: lint, typecheck, tests.

## Code structure and conventions (decided with author)

The author reads code through object-oriented design: small, encapsulated classes with
clear boundaries. Extension must mean adding a file, not editing a large one.

- One class per file, about 100 lines per file. Folders by responsibility, each with an
  interface and its implementations: `banners/` (Banner, AlbertsonsBanner, StarMarketBanner,
  ShawsBanner), `tools/` (Tool, ToolRegistry, one class per MCP tool), `endpoints/`
  (Endpoint base: request, response schema, parsing; one class per site call), `http/`
  (StoreClient, RequestGuard, RateLimiter), `session/` (SessionStore, BrowserLogin),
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

0. **Recon.** Done once by the author on their own Star Market and Shaw's accounts
   (approved: may add/remove a test item and clip one coupon); end users never do this.
   Go/no-go: if plain HTTP is blocked broadly (not just one action), stop and decide
   with the author (keep a browser running, or switch to approach B). If changing
   store turns out to write to the account or reprice/clear the cart, raise it here.
   Log in to starmarket.com and shaws.com in a browser, record the internal
   calls for store lookup, search, product, coupons, clip, and cart. Write findings to
   `docs/api-notes.md` (no personal data). Confirm Star Market and Shaw's share them.
1. **Foundation.** Project scaffold, login/logout commands, session storage, store
   config, guarded HTTP client, `login_status`, `find_stores`, `set_store`,
   `search_products`, `get_product`. Read-only.
2. **Cart.** Cart tools; checkout guard tests.
3. **Savings.** Coupon tools, pacing, `plan_my_order` prompt, cost breakdown.
4. **Release.** README (install, privacy, ToS caveat, not-affiliated note), CI,
   npm publish, contributing notes.

## Left to the builder

- Exact endpoint shapes and auth headers (from Phase 0).
- Package/file layout, schema library (e.g. zod), error type design.
- Exact rate-limit numbers within "about one per second" for clipping.
- Whether login uses installed Chrome or bundled Chromium, based on what works.
