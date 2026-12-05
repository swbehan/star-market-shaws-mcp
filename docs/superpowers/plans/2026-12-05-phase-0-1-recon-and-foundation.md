# Phase 0–1: Recon and Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Learn the internal API starmarket.com / shaws.com use (Phase 0), then ship a read-only MCP server for Claude Code with terminal login, store selection, and product search (Phase 1).

**Architecture:** A local stdio MCP server in TypeScript. A real browser (the user's installed Chrome via `playwright-core`) is used only by the `login` CLI command, which saves session cookies to a 600-mode file. Every network call goes through one guarded HTTP client that enforces a host allowlist, an endpoint allowlist, a checkout/payment denylist, read-only mode, and a rate limit. API responses are validated with zod so site changes surface as clear errors.

**Tech Stack:** Node ≥ 20, TypeScript (ESM), `@modelcontextprotocol/sdk`, `zod`, `playwright-core`, Vitest, ESLint (typescript-eslint flat config), Prettier, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-05-star-market-shaws-mcp-design.md`

## Global Constraints

- No tool, function, or endpoint that places an order, selects a slot, or touches payment. The guard refuses checkout/order/payment paths.
- No password or credential ever accepted as a tool argument or CLI flag. Login happens only in the browser window.
- No network calls except to the selected banner's own domains (allowlist), no telemetry.
- Nothing personal (email, name, address, phone, customer/household IDs, tokens) is logged, printed in tool output, or committed (including fixtures and `docs/api-notes.md`).
- Config dir: `$XDG_CONFIG_HOME/star-market-shaws-mcp/` else `~/.config/star-market-shaws-mcp/`; files written mode `0o600`, dir `0o700`.
- Banners: `starmarket` and `shaws` only. Read-only env var: `STORE_MCP_READ_ONLY=1`.
- API changes or unexpected responses produce an `ApiChangedError` with a message naming the endpoint; never a guessed or silently empty result.
- Laptop constraint: before launching a browser (Task 2, Task 5 manual check), run `pgrep -fl 'pytest|vitest|playwright|docker compose|docker build'`; if another session's heavy job is running, wait and tell the author. Close the browser when done. Locally run only the test files being changed plus lint/typecheck; CI runs the full suite.

## Review Focus

1. Session expires mid-conversation → every tool returns "Your Star Market session expired. Run `npx star-market-shaws-mcp login` in a terminal." (no stack trace, no partial data). Test in Task 6.
2. No store selected yet → `search_products` says to call `find_stores`/`set_store` first, does not fall back to an arbitrary store. Test in Task 8.
3. Search with zero hits → success with an empty list and "No products found for …", distinct from `ApiChangedError`. Test in Task 8.
4. Weighed / per-lb items and items with no member price → nullable `memberPrice` / `unitPrice`, parsed without crashing. Test in Task 8.
5. Banner switched after login (session for `starmarket`, config now `shaws`) → `login_status` reports not logged in for Shaw's; client refuses to send Star Market cookies to shaws.com. Tests in Tasks 5 and 6.

---

## File structure

```
package.json, tsconfig.json, eslint.config.js, .prettierrc, vitest.config.ts, .gitignore
.github/workflows/ci.yml
src/
  cli.ts                 # bin entry: no args → MCP server; `login`, `logout`
  errors.ts              # SessionExpiredError, ApiChangedError, GuardError, NotConfiguredError, ReadOnlyError
  config/banners.ts      # Banner type + per-banner hosts
  config/paths.ts        # config dir resolution
  config/config.ts       # load/save { banner, storeId }
  session/store.ts       # read/write/delete session file
  session/login.ts       # Playwright login flow
  http/guard.ts          # allow/deny decision for a request
  http/rateLimit.ts      # simple async rate limiter
  http/client.ts         # StoreClient: the only thing that does fetch()
  api/schemas.ts         # zod schemas for raw responses (from api-notes)
  api/types.ts           # Store, Product (our clean shapes)
  api/stores.ts          # findStores()
  api/products.ts        # searchProducts(), getProduct()
  mcp/server.ts          # builds McpServer, registers tools
  mcp/tools.ts           # tool handlers + error → message mapping
scripts/
  recon.ts               # Phase 0 HAR recorder
  scrub.ts               # PII scrubber for fixtures (also used by tests)
tests/ (mirrors src/), tests/fixtures/*.json
docs/api-notes.md
```

---

## Phase 0: Recon

### Task 1: Scaffold + PII scrubber

**Files:**
- Create: `package.json`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `vitest.config.ts`, `.gitignore`, `.github/workflows/ci.yml`, `scripts/scrub.ts`
- Test: `tests/scripts/scrub.test.ts`

**Interfaces:**
- Produces: `scrub(value: unknown): unknown` (deep copy with PII replaced), exported from `scripts/scrub.ts`; CLI `npx tsx scripts/scrub.ts <in.json> <out.json>`.

- [ ] **Step 1:** Create the scaffold. `package.json`: name `star-market-shaws-mcp`, `"type": "module"`, `"bin": {"star-market-shaws-mcp": "dist/cli.js"}`, `engines.node ">=20"`, scripts `build` (tsc), `test` (vitest run), `lint` (eslint .), `typecheck` (tsc --noEmit), `format:check` (prettier --check .). Deps: `@modelcontextprotocol/sdk`, `zod`, `playwright-core`. Dev: `typescript`, `tsx`, `vitest`, `eslint`, `typescript-eslint`, `prettier`, `@types/node`. tsconfig: `module`/`moduleResolution` `NodeNext`, `strict`, `outDir dist`, `rootDir src`. `.gitignore`: `node_modules`, `dist`, `recon/`, `*.har`. CI: on push/PR, Node 20 and 22, `npm ci && npm run lint && npm run typecheck && npm test && npm run build`.
- [ ] **Step 2: Write failing tests** in `tests/scripts/scrub.test.ts`:
  - `replaces emails`: `scrub({a: "x@y.com"})` → `{a: "<email>"}`
  - `replaces values under sensitive keys` (case-insensitive key match on `email, firstName, lastName, name` (only inside objects that also have an email/phone/address key), `phone, address, addressLine1, street, zip, postalCode, customerId, householdId, clubCard, loyalty, token, accessToken, refreshToken, authorization, cookie, uuid`): value → `"<redacted>"`
  - `keeps product data`: `{name: "Bananas", price: 0.29, upc: "000000004011"}` unchanged
  - `walks arrays and nesting`, `does not mutate input`
- [ ] **Step 3:** Run `npx vitest run tests/scripts/scrub.test.ts` → FAIL (module not found).
- [ ] **Step 4:** Implement `scrub` and the CLI wrapper.
- [ ] **Step 5:** Run the test → PASS; run `npm run lint && npm run typecheck` → clean.
- [ ] **Step 6:** Commit `chore: scaffold project and add fixture scrubber`.

### Task 2: Record and document the site's internal API (with the author)

**Files:**
- Create: `scripts/recon.ts`, `docs/api-notes.md`, `tests/fixtures/{starmarket,shaws}/*.json`

**Interfaces:**
- Consumes: `scrub` (Task 1).
- Produces: `docs/api-notes.md` with, per action: method, URL pattern, required headers/cookies (names only), query/body params, response shape, and whether the two banners differ. Actions: store lookup by ZIP, set/choose store, search, product details, list coupons/for U deals, clip coupon, get cart, add/update/remove cart item, plus the URL patterns of checkout/order/payment/slot calls (for the denylist). Scrubbed fixtures named `<action>.json` (e.g. `search-bananas.json`, `search-empty.json`, `search-weighed.json`, `product.json`, `stores-by-zip.json`, `session-expired.json` if observable).

- [ ] **Step 1:** Write `scripts/recon.ts`: `npx tsx scripts/recon.ts <banner>` launches headed Chrome (`chromium.launch({channel: "chrome", headless: false})`) with a fresh context recording a HAR to `recon/<banner>-<timestamp>.har` (gitignored), filtered (`recordHar.urlFilter`) to the banner's domains. Prints instructions, waits for the window to close.
- [ ] **Step 2:** Check for heavy jobs (Global Constraints). Run recon for `starmarket` with the author: they log in; then search "bananas", a nonsense term, and a weighed item ("ground beef"); open a product; look up stores by a ZIP; view coupons; clip one coupon; add one item, change its quantity, remove it; open (do not submit) the cart page. Repeat a shorter pass for `shaws`. Author must not click "Place order".
- [ ] **Step 3:** Analyze the HARs; write `docs/api-notes.md`. Note any bot-protection signals (challenge pages, required browser-generated headers, 403s on replay).
- [ ] **Step 4:** Replay test: with cookies from the HAR, call search, product, and cart-read endpoints with plain `fetch` from a throwaway script in `recon/`. Record in api-notes which actions work over plain HTTP.
- [ ] **Step 5:** Extract fixtures, pass them through `scrub`, then grep them for the author's email, name, ZIP, and street; must be zero hits. Delete the HAR files.
- [ ] **Step 6:** Commit `docs: record Star Market/Shaw's internal API notes and fixtures`.

### Task 3: Checkpoint with the author (go/no-go)

- [ ] **Step 1:** Report: which actions work over plain HTTP; whether banners share endpoints; whether choosing a store writes to the account or reprices/clears the cart; anything blocked.
- [ ] **Step 2:** If plain HTTP is broadly blocked: stop. Author decides (persistent browser vs approach B). Otherwise update `src/api/schemas.ts`-related details in Tasks 7–8 of this plan to the recorded endpoints and continue.

---

## Phase 1: Foundation

### Task 4: Errors, banners, paths, config

**Files:**
- Create: `src/errors.ts`, `src/config/banners.ts`, `src/config/paths.ts`, `src/config/config.ts`
- Test: `tests/config/config.test.ts`

**Interfaces:**
- Produces:
  - `class SessionExpiredError`, `ApiChangedError(endpoint: string, detail: string)`, `GuardError(url: string)`, `NotConfiguredError(what: "store" | "login")`, `ReadOnlyError(action: string)`, all `extends Error`.
  - `type Banner = "starmarket" | "shaws"`; `BANNERS: Record<Banner, { displayName: string; hosts: string[]; homeUrl: string }>` (`Star Market` / `Shaw's`; hosts from api-notes).
  - `configDir(env = process.env): string`.
  - `interface Config { banner: Banner; storeId: string | null }`; `loadConfig(dir?): Promise<Config>` (defaults `{banner: "starmarket", storeId: null}`; env `STORE_MCP_BANNER` overrides banner); `saveConfig(cfg, dir?): Promise<void>`.

- [ ] **Step 1: Failing tests:** `configDir` honors `XDG_CONFIG_HOME` and falls back to `~/.config/star-market-shaws-mcp`; `loadConfig` returns defaults when no file; round-trip save/load; saved file mode is `0o600` and dir `0o700`; invalid banner in file → throws a clear error; `STORE_MCP_BANNER=shaws` overrides. Use a temp dir.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: config, banners, and error types`.

### Task 5: Session storage and login/logout commands

**Files:**
- Create: `src/session/store.ts`, `src/session/login.ts`
- Test: `tests/session/store.test.ts`

**Interfaces:**
- Consumes: `configDir`, `Banner`, `BANNERS`.
- Produces:
  - `interface Session { banner: Banner; cookies: { name: string; value: string; domain: string; path: string; expires: number }[]; savedAt: string }`
  - `readSession(banner: Banner, dir?): Promise<Session | null>` (null if file missing or file's banner differs)
  - `writeSession(s: Session, dir?): Promise<void>` (file `session-<banner>.json`, mode 0o600)
  - `deleteSession(banner: Banner, dir?): Promise<void>`
  - `login(banner: Banner): Promise<void>`: headed Chrome to `BANNERS[banner].homeUrl` sign-in; polls until the logged-in cookie named in api-notes appears (timeout 10 min); saves only cookies whose domain matches `BANNERS[banner].hosts`; closes the browser. If Chrome isn't installed, throws with "Install Google Chrome, or run `npx playwright install chromium`" and retries with bundled Chromium if present.

- [ ] **Step 1: Failing tests:** round-trip write/read; file mode 0o600; `readSession("shaws")` returns null when only a starmarket session exists (Review Focus 5); `deleteSession` removes file and is a no-op when missing; corrupt JSON → returns null (treat as logged out).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement store.ts and login.ts. **Step 4:** Run → PASS.
- [ ] **Step 5: Manual check** (heavy-job check first): `npx tsx src/cli.ts login` is wired in Task 9; for now run `npx tsx -e "import('./src/session/login.ts').then(m=>m.login('starmarket'))"`, log in, confirm the session file exists with mode 600 and contains no password.
- [ ] **Step 6:** Commit `feat: browser login and local session storage`.

### Task 6: Guarded HTTP client

**Files:**
- Create: `src/http/guard.ts`, `src/http/rateLimit.ts`, `src/http/client.ts`
- Test: `tests/http/guard.test.ts`, `tests/http/client.test.ts`

**Interfaces:**
- Consumes: errors, `Banner`, `BANNERS`, `Session`.
- Produces:
  - `type EndpointKind = "stores" | "search" | "product" | "coupons" | "clip" | "cart-read" | "cart-write"`
  - `classify(method: string, url: URL, banner: Banner): EndpointKind` — throws `GuardError` for hosts outside `BANNERS[banner].hosts`, for any path matching the denylist (`/checkout`, `/order`, `/payment`, `/slot`, plus patterns from api-notes), and for anything not on the allowlist (patterns from api-notes).
  - `WRITE_KINDS: ReadonlySet<EndpointKind>` = `{"clip", "cart-write"}`.
  - `createRateLimiter(minIntervalMs: number): () => Promise<void>`.
  - `class StoreClient { constructor(opts: { banner: Banner; session: Session | null; readOnly: boolean; fetchImpl?: typeof fetch; minIntervalMs?: number }); request<T>(method: string, url: string, schema: z.ZodType<T>, body?: unknown): Promise<T> }` — classify → refuse writes when `readOnly` (`ReadOnlyError`) → throw `NotConfiguredError("login")` when no session → wait for rate limiter (default 500 ms) → fetch with only that banner's cookies → 401/403-with-login-redirect → `SessionExpiredError`; other non-2xx or schema failure → `ApiChangedError(endpoint kind, short reason)` (no response body in the message).

- [ ] **Step 1: Failing guard tests:** allows each recorded endpoint for its banner; refuses `https://evil.com/...`; refuses a Star Market endpoint when banner is `shaws`; refuses `POST` to every checkout/order/payment/slot URL recorded in api-notes plus synthetic `/checkout`, `/abs/pub/order/submit`; refuses unknown paths on an allowed host.
- [ ] **Step 2: Failing client tests** (fake `fetchImpl`): read-only mode refuses `cart-write` and `clip` before fetch is called; no session → `NotConfiguredError`; 401 → `SessionExpiredError` (Review Focus 1); 200 with wrong shape → `ApiChangedError` naming the endpoint; cookies sent are only the session's, and never sent to a non-allowlisted host; two calls are spaced ≥ `minIntervalMs`.
- [ ] **Step 3:** Run both files → FAIL. **Step 4:** Implement. **Step 5:** Run → PASS.
- [ ] **Step 6:** Commit `feat: guarded HTTP client with checkout denylist and read-only mode`.

### Task 7: Store lookup

**Files:**
- Create: `src/api/types.ts`, `src/api/schemas.ts` (stores part), `src/api/stores.ts`
- Test: `tests/api/stores.test.ts` (uses `tests/fixtures/<banner>/stores-by-zip.json`)

**Interfaces:**
- Consumes: `StoreClient`.
- Produces: `interface Store { id: string; name: string; address: string; city: string; distanceMiles: number | null }`; `findStores(client: StoreClient, zip: string): Promise<Store[]>`.

- [ ] **Step 1: Failing tests:** parses fixture into `Store[]`; rejects a ZIP that isn't 5 digits without calling fetch; empty result → `[]`.
- [ ] **Step 2:** FAIL → **Step 3:** implement per api-notes → **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: store lookup by ZIP`.

### Task 8: Product search and details

**Files:**
- Modify: `src/api/types.ts`, `src/api/schemas.ts`
- Create: `src/api/products.ts`
- Test: `tests/api/products.test.ts`

**Interfaces:**
- Consumes: `StoreClient`, `Config`.
- Produces:
  - `interface Product { id: string; name: string; size: string | null; regularPrice: number | null; memberPrice: number | null; unitPrice: { amount: number; unit: string } | null; soldByWeight: boolean; inStock: boolean | null; dealIds: string[] }`
  - `searchProducts(client: StoreClient, storeId: string | null, query: string, limit = 20): Promise<Product[]>` — throws `NotConfiguredError("store")` when `storeId` is null; `limit` clamped 1–50.
  - `getProduct(client: StoreClient, storeId: string | null, productId: string): Promise<Product>`

- [ ] **Step 1: Failing tests:** `search-bananas.json` → products with prices; `search-empty.json` → `[]` (Review Focus 3); `search-weighed.json` → `soldByWeight: true`, null member price allowed (Review Focus 4); null storeId → `NotConfiguredError("store")` and fetch not called (Review Focus 2); limit clamping; `product.json` → one `Product`.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: product search and details`.

### Task 9: MCP server, tools, and CLI

**Files:**
- Create: `src/mcp/tools.ts`, `src/mcp/server.ts`, `src/cli.ts`
- Test: `tests/mcp/tools.test.ts`

**Interfaces:**
- Consumes: everything above.
- Produces tools (names exact): `login_status`, `find_stores {zip}`, `set_store {store_id}`, `search_products {query, limit?}`, `get_product {product_id}`. Each returns text content plus JSON. `toolErrorMessage(e: unknown, banner: Banner): string` maps: `SessionExpiredError`/`NotConfiguredError("login")` → "You're not logged in to {displayName} (or the session expired). Ask the user to run `npx star-market-shaws-mcp login` in a terminal."; `NotConfiguredError("store")` → "No store selected. Use find_stores with a ZIP code, then set_store."; `ReadOnlyError` → "Read-only mode is on (STORE_MCP_READ_ONLY=1); {action} is disabled."; `ApiChangedError` → "{displayName}'s site changed ({endpoint}). Please update the package or report an issue at https://github.com/swbehan/star-market-shaws-mcp/issues."; `GuardError` → "Blocked: this server never contacts {url}." Anything else → "Unexpected error" with no stack.
- CLI: `star-market-shaws-mcp` (no args) starts stdio server; `login [--banner starmarket|shaws]`; `logout [--banner ...]`; `--help`. Nothing written to stdout in server mode except MCP protocol (log to stderr).

- [ ] **Step 1: Failing tests:** each error class maps to its message (exact strings above); `set_store` persists `storeId` via `saveConfig`; `login_status` reports logged-out for the other banner (Review Focus 5); tool input schemas reject a missing `query` / bad `zip`; listed tool names are exactly the five above (no checkout-like tool can appear).
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS; `npm run lint && npm run typecheck && npm run build`.
- [ ] **Step 5: Manual smoke with the author** (heavy-job check first): `claude mcp add star-market -- node /Users/swbehan/star-market-shaws-mcp/dist/cli.js`; in Claude Code: login_status → find_stores → set_store → search "bananas". Then with `STORE_MCP_READ_ONLY=1` confirm search still works.
- [ ] **Step 6:** Commit `feat: MCP server with login status, store, and search tools`; push the branch, open a PR, let CI run; check-in with the author to close Phase 1.
