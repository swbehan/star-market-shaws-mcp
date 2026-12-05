# Phase 0–1: Recon and Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Learn the internal API starmarket.com / shaws.com use (Phase 0), then ship a read-only MCP server for Claude Code with terminal login, store selection, and product search (Phase 1).

**Architecture:** A local stdio MCP server in TypeScript built from small, encapsulated classes (one per file) behind interfaces: banners, endpoints, tools, CLI commands, errors. A real browser (the user's installed Chrome via `playwright-core`) is used only by the `login` command. Every network call goes through `StoreClient`, whose `RequestGuard` allows only registered `Endpoint` classes on the banner's own hosts and refuses checkout/payment paths, read-only writes, and bursts.

**Tech Stack:** Node ≥ 20, TypeScript (ESM, strict), `@modelcontextprotocol/sdk`, `zod`, `playwright-core`, Vitest, ESLint (typescript-eslint flat config), Prettier, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-05-star-market-shaws-mcp-design.md`

## Global Constraints

- No tool, endpoint, or command that places an order, selects a slot, or touches payment. `RequestGuard` refuses checkout/order/payment/slot paths even if registered.
- No password or credential ever accepted as a tool argument or CLI flag.
- No network calls except to the selected banner's hosts; no telemetry.
- Nothing personal (email, name, address, phone, customer/household IDs, tokens) is logged, returned in tool output, or committed (fixtures and `docs/api-notes.md` included).
- Config dir: `$XDG_CONFIG_HOME/star-market-shaws-mcp/` else `~/.config/star-market-shaws-mcp/`; files mode `0o600`, dir `0o700`.
- Banners: `starmarket`, `shaws`. Env: `STORE_MCP_BANNER`, `STORE_MCP_READ_ONLY=1`.
- Unexpected responses → `ApiChangedError` naming the endpoint; never guessed or silently empty results.
- Code rules (spec "Code structure and conventions"; written into `AGENTS.md` in Task 1 and enforced by ESLint): one class per file, ≤ 150 lines per file, ≤ 40 lines per function, max depth 3, complexity ≤ 10, named exports only, constructor injection, no module-level singletons, TSDoc only on public interfaces, no narrating comments.
- Laptop: before launching a browser, run `pgrep -fl 'pytest|vitest|playwright|docker compose|docker build'`; if another session's heavy job is running, wait and tell the author. Locally run only changed test files plus lint/typecheck; CI runs the full suite.

## Review Focus

1. Session expires mid-conversation → tool says to run `npx star-market-shaws-mcp login` in a terminal; no stack trace or partial data. Test in Task 6.
2. No store selected → `search_products` says to use `find_stores` then `set_store`; never an arbitrary store. Test in Task 8.
3. Search with zero hits → success with empty list and "No products found for …", distinct from `ApiChangedError`. Test in Task 8.
4. Weighed/per-lb items and items with no member price → nullable fields, parsed without crashing. Test in Task 8.
5. Banner switched after login → `login_status` reports not logged in for the new banner; Star Market cookies never sent to shaws.com. Tests in Tasks 5 and 6.

---

## File structure

```
AGENTS.md  README.md  package.json  tsconfig.json  eslint.config.js  .prettierrc  vitest.config.ts  .gitignore
.github/workflows/ci.yml
docs/api-notes.md  docs/ARCHITECTURE.md  docs/ADDING-A-TOOL.md  docs/ADDING-A-STORE.md  docs/PRIVACY.md  docs/CONTRIBUTING.md
src/
  main.ts                         # bin entry: builds the object graph, runs CommandRouter
  errors/  StoreMcpError.ts  SessionExpiredError.ts  NotLoggedInError.ts  NoStoreSelectedError.ts
           ApiChangedError.ts  BlockedRequestError.ts  ReadOnlyError.ts  InvalidInputError.ts
  config/  ConfigPaths.ts  Config.ts  ConfigStore.ts
  banners/ Banner.ts  AlbertsonsBanner.ts  StarMarketBanner.ts  ShawsBanner.ts  BannerRegistry.ts
  session/ Session.ts  SessionStore.ts  BrowserLogin.ts
  http/    RateLimiter.ts  RequestGuard.ts  StoreClient.ts
  endpoints/ Endpoint.ts  EndpointKind.ts  StoresEndpoint.ts  SearchEndpoint.ts  ProductEndpoint.ts
  domain/  Store.ts  Product.ts
  tools/   Tool.ts  ToolContext.ts  ToolRegistry.ts  ToolResult.ts
           LoginStatusTool.ts  FindStoresTool.ts  SetStoreTool.ts  SearchProductsTool.ts  GetProductTool.ts
  mcp/     McpServerAdapter.ts        # bridges ToolRegistry to @modelcontextprotocol/sdk
  cli/     Command.ts  CommandRouter.ts  ServeCommand.ts  LoginCommand.ts  LogoutCommand.ts  HelpCommand.ts
scripts/   recon.ts  scrub.ts
tests/     mirrors src/;  tests/fakes/ (FakeFetch, InMemorySessionStore, ...);  tests/fixtures/<banner>/*.json
```

`domain/*.ts` hold plain types (`type Store = {...}`), not classes.

---

## Phase 0: Recon

### Task 1: Scaffold, coding rules, and PII scrubber

**Files:**

- Create: `package.json`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `vitest.config.ts`, `.gitignore`, `.github/workflows/ci.yml`, `AGENTS.md`, `scripts/scrub.ts`
- Test: `tests/scripts/scrub.test.ts`

**Interfaces:**

- Produces: `scrub(value: unknown): unknown` (deep copy, PII replaced) in `scripts/scrub.ts`; CLI `npx tsx scripts/scrub.ts <in.json> <out.json>`.

- [ ] **Step 1:** Scaffold. `package.json`: name `star-market-shaws-mcp`, `"type": "module"`, `"bin": {"star-market-shaws-mcp": "dist/main.js"}`, `engines.node ">=20"`, `files: ["dist"]`, scripts `build`, `test` (vitest run), `lint`, `typecheck`, `format`, `format:check`. Deps: `@modelcontextprotocol/sdk`, `zod`, `playwright-core`. Dev: `typescript`, `tsx`, `vitest`, `eslint`, `@eslint/js`, `typescript-eslint`, `prettier`, `@types/node`. tsconfig: `NodeNext`, `strict`, `outDir dist`, `rootDir src`. ESLint config sets the code rules from Global Constraints (`max-classes-per-file: 1`, `max-lines: [error, {max: 150, skipBlankLines: true, skipComments: true}]`, `max-lines-per-function: 40`, `max-depth: 3`, `complexity: 10`, `no-restricted-exports` default, plus typescript-eslint recommended). `.gitignore`: `node_modules`, `dist`, `recon/`, `*.har`, `coverage`. CI: push + PR, Node 20 and 22, `npm ci`, lint, typecheck, format:check, test, build.
- [ ] **Step 2:** Write `AGENTS.md` in Stewart's style: before-you-start, writing code (the OOD rules above, with "add a file, don't grow one"), safety rules (no checkout path, no credentials as input, no PII in fixtures/logs/issues), testing (fixtures only, never the live site in tests), docs to update when adding a tool or store.
- [ ] **Step 3: Failing tests** in `tests/scripts/scrub.test.ts`: `replaces emails anywhere` (`"x@y.com"` → `"<email>"`); `redacts sensitive keys` (case-insensitive: `email, firstName, lastName, phone, address, addressLine1, street, zip, postalCode, customerId, householdId, clubCard, loyaltyNumber, token, accessToken, refreshToken, authorization, cookie, uuid`) → `"<redacted>"`; `keeps product data` (`{name: "Bananas", price: 0.29, upc: "000000004011"}` unchanged); `walks arrays and nesting`; `does not mutate input`.
- [ ] **Step 4:** `npx vitest run tests/scripts/scrub.test.ts` → FAIL.
- [ ] **Step 5:** Implement `scrub` + CLI wrapper.
- [ ] **Step 6:** Test → PASS; `npm run lint && npm run typecheck` clean.
- [ ] **Step 7:** Commit `chore: scaffold project, coding rules, and fixture scrubber`.

### Task 2: Record and document the site's internal API (with the author)

**Files:**

- Create: `scripts/recon.ts`, `docs/api-notes.md`, `tests/fixtures/{starmarket,shaws}/*.json`

**Interfaces:**

- Consumes: `scrub`.
- Produces: `docs/api-notes.md` listing per action (store lookup by ZIP, choose store, search, product, coupons/for U, clip, cart read, cart add/update/remove) the method, URL pattern, required header and cookie _names_, params, response shape, banner differences; plus the URL patterns of checkout/order/payment/slot calls for the guard's denylist; and the name of the cookie that shows a user is logged in. Fixtures: `stores-by-zip.json`, `search-bananas.json`, `search-empty.json`, `search-weighed.json`, `product.json`, and `session-expired.json` if observable.

- [ ] **Step 1:** `scripts/recon.ts <banner>`: headed Chrome (`chromium.launch({channel: "chrome", headless: false})`), context recording HAR to `recon/<banner>-<timestamp>.har` (gitignored) with `urlFilter` on the banner's domains; prints instructions; exits when the window closes.
- [ ] **Step 2:** Heavy-job check. With the author on Star Market: log in; search "bananas", a nonsense word, and "ground beef"; open a product; store lookup by ZIP; view coupons; clip one coupon; add one item, change quantity, remove it; open (not submit) the cart page. Shorter pass on Shaw's. The author never clicks "Place order".
- [ ] **Step 3:** Analyze HARs, write `docs/api-notes.md`; record any bot-protection signals.
- [ ] **Step 4:** Replay search, product, and cart-read with plain `fetch` from a throwaway script under `recon/`; record which work over plain HTTP.
- [ ] **Step 5:** Extract fixtures through `scrub`; grep them and api-notes for the author's email, name, ZIP, street → zero hits. Delete the HARs.
- [ ] **Step 6:** Commit `docs: record Star Market/Shaw's internal API notes and fixtures`.

### Task 3: Checkpoint with the author (go/no-go)

- [ ] **Step 1:** Report: plain-HTTP results per action, whether banners share endpoints, whether choosing a store writes to the account or reprices/clears the cart, anything blocked.
- [ ] **Step 2:** If broadly blocked: stop; author decides (persistent browser vs approach B). Otherwise fill the recorded URLs/schemas into Tasks 6–8 and continue.

---

## Phase 1: Foundation

### Task 4: Errors, config, and banners

**Files:**

- Create: `src/errors/*.ts`, `src/config/{ConfigPaths,Config,ConfigStore}.ts`, `src/banners/{Banner,AlbertsonsBanner,StarMarketBanner,ShawsBanner,BannerRegistry}.ts`
- Test: `tests/errors/errors.test.ts`, `tests/config/ConfigStore.test.ts`, `tests/banners/BannerRegistry.test.ts`

**Interfaces:**

- Produces:
  - `abstract class StoreMcpError extends Error { abstract userMessage(banner: Banner): string }`. Subclasses and their exact `userMessage` text (`{name}` = `banner.displayName`):
    - `NotLoggedInError`, `SessionExpiredError` → "You're not logged in to {name} (or your session expired). Ask the user to run `npx star-market-shaws-mcp login` in a terminal."
    - `NoStoreSelectedError` → "No store selected. Use find_stores with a ZIP code, then set_store."
    - `ReadOnlyError(action: string)` → "Read-only mode is on (STORE_MCP_READ_ONLY=1), so {action} is disabled."
    - `ApiChangedError(endpoint: string)` → "{name}'s website changed ({endpoint}). Update the package or report it at https://github.com/swbehan/star-market-shaws-mcp/issues."
    - `BlockedRequestError(url: string)` → "Blocked: this server never contacts {url}."
    - `InvalidInputError(detail: string)` → "Invalid input: {detail}"
  - `interface Banner { readonly id: BannerId; readonly displayName: string; readonly hosts: readonly string[]; readonly homeUrl: string; readonly loginCookieName: string; ownsHost(host: string): boolean }`, `type BannerId = "starmarket" | "shaws"`.
  - `abstract class AlbertsonsBanner implements Banner` (shared `ownsHost`); `StarMarketBanner`, `ShawsBanner` supply values from api-notes.
  - `class BannerRegistry { constructor(banners: Banner[]); get(id: string): Banner /* throws InvalidInputError */; ids(): BannerId[] }`
  - `class ConfigPaths { constructor(env: NodeJS.ProcessEnv, homeDir: string); dir(): string; file(name: string): string }`
  - `type Config = { bannerId: BannerId; storeId: string | null }`
  - `class ConfigStore { constructor(paths: ConfigPaths, env: NodeJS.ProcessEnv); load(): Promise<Config>; save(config: Config): Promise<void>; isReadOnly(): boolean }`

- [ ] **Step 1: Failing tests:** each error's `userMessage` equals the exact text; `ConfigPaths` honors `XDG_CONFIG_HOME`, falls back to `~/.config/star-market-shaws-mcp`; `ConfigStore.load` defaults `{bannerId: "starmarket", storeId: null}`; save/load round trip in a temp dir; file `0o600`, dir `0o700`; `STORE_MCP_BANNER=shaws` overrides; invalid banner in file → `InvalidInputError`; `isReadOnly` true only for `STORE_MCP_READ_ONLY=1`; `BannerRegistry.get("safeway")` → `InvalidInputError`; `StarMarketBanner.ownsHost` true for its hosts, false for shaws hosts.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint.
- [ ] **Step 5:** Commit `feat: errors, config, and banners`.

### Task 5: Session storage and browser login

**Files:**

- Create: `src/session/{Session,SessionStore,BrowserLogin}.ts`
- Test: `tests/session/SessionStore.test.ts`, `tests/fakes/InMemorySessionStore.ts`

**Interfaces:**

- Consumes: `ConfigPaths`, `Banner`.
- Produces:
  - `type Cookie = { name: string; value: string; domain: string; path: string; expires: number }`; `type Session = { bannerId: BannerId; cookies: Cookie[]; savedAt: string }`
  - `interface SessionRepository { read(banner: Banner): Promise<Session | null>; write(session: Session): Promise<void>; delete(banner: Banner): Promise<void> }`
  - `class SessionStore implements SessionRepository` (file `session-<bannerId>.json`, `0o600`; corrupt or other-banner file → `null`)
  - `class BrowserLogin { constructor(launcher: () => Promise<Browser>); run(banner: Banner): Promise<Session> }` — opens `banner.homeUrl`, waits (10 min max) for `banner.loginCookieName`, keeps only cookies where `banner.ownsHost(domain)`, closes the browser. Default launcher tries `channel: "chrome"`, then bundled Chromium; if neither exists, throws with "Install Google Chrome, or run `npx playwright install chromium`."

- [ ] **Step 1: Failing tests:** round trip; `0o600`; reading `shaws` with only a `starmarket` session → `null` (Review Focus 5); delete is a no-op when missing; corrupt JSON → `null`.
- [ ] **Step 2:** FAIL → **Step 3:** implement (BrowserLogin is verified manually in Task 9) → **Step 4:** PASS + lint.
- [ ] **Step 5:** Commit `feat: session storage and browser login`.

### Task 6: Endpoints, request guard, and store client

**Files:**

- Create: `src/endpoints/{EndpointKind,Endpoint}.ts`, `src/http/{RateLimiter,RequestGuard,StoreClient}.ts`
- Test: `tests/http/RequestGuard.test.ts`, `tests/http/StoreClient.test.ts`, `tests/fakes/FakeFetch.ts`

**Interfaces:**

- Consumes: errors, `Banner`, `SessionRepository`.
- Produces:
  - `type EndpointKind = "stores" | "search" | "product" | "coupons" | "clip" | "cart-read" | "cart-write"`; `isWrite(kind: EndpointKind): boolean` (`clip`, `cart-write`).
  - `abstract class Endpoint<TParams, TResult> { abstract readonly kind: EndpointKind; abstract readonly name: string; abstract buildRequest(banner: Banner, params: TParams): { method: string; url: URL; body?: unknown }; abstract readonly schema: z.ZodType; abstract parse(raw: unknown, params: TParams): TResult }`
  - `class RequestGuard { constructor(denyPatterns: RegExp[]); check(banner: Banner, endpoint: Endpoint<unknown, unknown>, url: URL): void }` — throws `BlockedRequestError` when host not owned by banner or path matches a deny pattern. `DEFAULT_DENY_PATTERNS` (own export in `RequestGuard.ts`): `/checkout/i`, `/\/order(s)?\b/i` except read paths recorded in api-notes, `/payment/i`, `/slot/i`, plus api-notes patterns.
  - `class RateLimiter { constructor(minIntervalMs: number, now?: () => number, sleep?: (ms: number) => Promise<void>); wait(): Promise<void> }`
  - `class StoreClient { constructor(deps: { banner: Banner; sessions: SessionRepository; guard: RequestGuard; limiter: RateLimiter; readOnly: boolean; fetch: typeof fetch }); call<P, R>(endpoint: Endpoint<P, R>, params: P): Promise<R> }` — order: read-only check for writes (`ReadOnlyError`) → guard → session (`NotLoggedInError`) → limiter → fetch with only that banner's cookies → 401, or redirect to sign-in → `SessionExpiredError`; other non-2xx or schema failure → `ApiChangedError(endpoint.name)`.

- [ ] **Step 1: Failing guard tests** (with a tiny test Endpoint): allows owned host; refuses `https://evil.example/`; refuses a Star Market URL when banner is Shaw's; refuses every checkout/order-submit/payment/slot URL from api-notes plus synthetic `/checkout` and `/order/submit`.
- [ ] **Step 2: Failing client tests** (`FakeFetch`): read-only refuses a `cart-write` endpoint before fetch; no session → `NotLoggedInError`; 401 → `SessionExpiredError` (Review Focus 1); 200 with wrong shape → `ApiChangedError` naming the endpoint; Cookie header contains only the session's cookies (Review Focus 5); two calls spaced ≥ `minIntervalMs` (fake clock).
- [ ] **Step 3:** FAIL → **Step 4:** implement → **Step 5:** PASS + lint.
- [ ] **Step 6:** Commit `feat: endpoint base, request guard, and store client`.

### Task 7: Store lookup endpoint

**Files:**

- Create: `src/domain/Store.ts`, `src/endpoints/StoresEndpoint.ts`
- Test: `tests/endpoints/StoresEndpoint.test.ts`

**Interfaces:**

- Produces: `type Store = { id: string; name: string; address: string; city: string; distanceMiles: number | null }`; `class StoresEndpoint extends Endpoint<{ zip: string }, Store[]>` (kind `stores`, URL/schema from api-notes).

- [ ] **Step 1: Failing tests:** fixture → `Store[]`; empty response → `[]`; `buildRequest` builds the recorded URL for each banner.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint.
- [ ] **Step 5:** Commit `feat: store lookup endpoint`.

### Task 8: Search and product endpoints

**Files:**

- Create: `src/domain/Product.ts`, `src/endpoints/{SearchEndpoint,ProductEndpoint}.ts`
- Test: `tests/endpoints/SearchEndpoint.test.ts`, `tests/endpoints/ProductEndpoint.test.ts`

**Interfaces:**

- Produces:
  - `type Product = { id: string; name: string; size: string | null; regularPrice: number | null; memberPrice: number | null; unitPrice: { amount: number; unit: string } | null; soldByWeight: boolean; inStock: boolean | null; dealIds: string[] }`
  - `class SearchEndpoint extends Endpoint<{ storeId: string; query: string; limit: number }, Product[]>` (kind `search`)
  - `class ProductEndpoint extends Endpoint<{ storeId: string; productId: string }, Product>` (kind `product`)

- [ ] **Step 1: Failing tests:** `search-bananas.json` → products with prices; `search-empty.json` → `[]` (Review Focus 3); `search-weighed.json` → `soldByWeight: true`, null `memberPrice` allowed (Review Focus 4); `product.json` → one `Product`; request URLs include the store ID and limit.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint.
- [ ] **Step 5:** Commit `feat: search and product endpoints`.

### Task 9: Tools, MCP adapter, CLI, and docs

**Files:**

- Create: `src/tools/*.ts`, `src/mcp/McpServerAdapter.ts`, `src/cli/*.ts`, `src/main.ts`, `README.md`, `docs/{ARCHITECTURE,ADDING-A-TOOL,ADDING-A-STORE,PRIVACY,CONTRIBUTING}.md`
- Test: `tests/tools/*.test.ts`, `tests/tools/ToolRegistry.test.ts`, `tests/cli/CommandRouter.test.ts`

**Interfaces:**

- Consumes: everything above.
- Produces:
  - `type ToolResult = { text: string; data?: unknown }`
  - `type ToolContext = { banner: Banner; config: ConfigStore; sessions: SessionRepository; client: StoreClient }`
  - `interface Tool<I = unknown> { readonly name: string; readonly description: string; readonly input: z.ZodType<I>; execute(input: I, ctx: ToolContext): Promise<ToolResult> }`
  - `class ToolRegistry { constructor(tools: Tool[]); list(): Tool[]; run(name: string, rawInput: unknown, ctx: ToolContext): Promise<ToolResult> }` — validates input (`InvalidInputError`), catches `StoreMcpError` → `{ text: err.userMessage(banner) }`, any other error → `{ text: "Unexpected error." }` with no stack.
  - Tools (names exact): `LoginStatusTool` `login_status {}`; `FindStoresTool` `find_stores {zip: 5 digits}`; `SetStoreTool` `set_store {store_id}`; `SearchProductsTool` `search_products {query, limit? 1–50 default 20}` (throws `NoStoreSelectedError` when `storeId` null; zero results → "No products found for "{query}"." with `data: []`); `GetProductTool` `get_product {product_id}`.
  - `class McpServerAdapter { constructor(registry: ToolRegistry, ctxFactory: () => Promise<ToolContext>); start(transport: Transport): Promise<void> }`
  - `interface Command { readonly name: string; readonly summary: string; run(args: string[]): Promise<number> }`; `CommandRouter`, `ServeCommand` (default), `LoginCommand [--banner]`, `LogoutCommand [--banner]`, `HelpCommand`. Server mode writes only MCP protocol to stdout (logs to stderr).

- [ ] **Step 1: Failing tests:** `ToolRegistry.list()` names are exactly the five above; registry maps each error subclass to its `userMessage`; invalid `zip`/missing `query` → "Invalid input: …"; `SearchProductsTool` with null store → `NoStoreSelectedError` message and no fetch (Review Focus 2); zero results message (Review Focus 3); `SetStoreTool` persists `storeId`; `LoginStatusTool` reports logged out for Shaw's when only Star Market has a session (Review Focus 5); `CommandRouter` routes `login`, `logout`, `--help`, no args → serve, unknown → help + exit code 1.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS; `npm run lint && npm run typecheck && npm run build`.
- [ ] **Step 5:** Write docs: README (what it is, can/can't, quickstart: install Node, `npx star-market-shaws-mcp login`, `claude mcp add star-market -- npx -y star-market-shaws-mcp`, first prompts, read-only mode, logout, not-affiliated and ToS caveat); ARCHITECTURE (folders, object graph built in `main.ts`, request flow through the guard); ADDING-A-TOOL and ADDING-A-STORE (step lists: which file to add, which registry line, which tests and docs); PRIVACY (what's stored, where, how to delete, what's never sent); CONTRIBUTING (setup, rules link to AGENTS.md, fixtures-only tests, PR checklist).
- [ ] **Step 6: Manual smoke with the author** (heavy-job check first): `node dist/main.js login`; `claude mcp add star-market -- node /Users/swbehan/star-market-shaws-mcp/dist/main.js`; in Claude Code: login_status → find_stores → set_store → search "bananas"; repeat search with `STORE_MCP_READ_ONLY=1`.
- [ ] **Step 7:** Commit `feat: MCP tools, server, CLI, and docs`; push the branch, open a PR, watch CI; check in with the author to close Phase 1.
