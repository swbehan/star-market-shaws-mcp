# Phase 1: Extension Bridge Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A read-only version that works end to end: Claude Code calls `connection_status`, `search_products` and `get_product`; the MCP server forwards each call to a Chrome extension, which runs the site call inside the user's logged-in Star Market or Shaw's tab and returns only product data.

**Architecture:** npm workspaces with three packages. `shared` holds what both sides need: errors, banners, operations (direct site calls, and search through the site's own search page), parsers to clean domain types, the request guard, and the bridge message schemas. `extension` (Manifest V3) finds or opens a store tab, loads the account context (store ID, account IDs and login token, which never leave the extension), runs direct calls through the guard with `fetch` from the content script, runs searches by loading the site's search page in its own background tab and reading the page's own reply, and talks to the server over a WebSocket. `server` hosts that WebSocket on `127.0.0.1`, accepts only the extension's origin, validates every reply against strict schemas, and exposes the MCP tools.

**Tech Stack:** Node ≥ 22, TypeScript (ESM, strict), npm workspaces, `@modelcontextprotocol/sdk`, `zod`, `ws`, esbuild (extension bundle), Vitest, ESLint, Prettier.

**Spec:** `docs/superpowers/specs/2026-12-05-star-market-shaws-mcp-design.md`. Site details: `docs/api-notes.md`. Supersedes Phase 1 of `2026-12-05-phase-0-1-recon-and-foundation.md`.

## Global Constraints

- Never place an order: no endpoint for checkout, orders, payment, slots, reservations, subscriptions, or account/store-preference writes. `RequestGuard` denies them by path even if registered.
- No password, cookie, or token is ever accepted as input, stored by the server, or sent to the server.
- Privacy rule: only products, prices, coupons, cart lines/totals, and the store's public name and town cross from extension to server. Customer/household IDs, ZIP, address, name, email, tokens stay in the extension. Server-side zod schemas are `.strict()` so unexpected fields are rejected.
- Site calls happen only inside the store tab, only to the banner's own host. The extension's `host_permissions` list only `https://www.starmarket.com/*` and `https://www.shaws.com/*`.
- The store is the one already chosen on the account; nothing changes it.
- Unexpected responses → `ApiChangedError` naming the endpoint.
- Code rules from `AGENTS.md` (one class per file, ≤ 150 lines/file, ≤ 40 lines/function, constructor injection, no singletons, TSDoc only on public interfaces), enforced by ESLint.
- Tests use fixtures in `tests/fixtures/` only; no test calls the live site.
- Laptop: before loading Chrome for a manual step, check `pgrep -fl 'pytest|vitest|playwright|docker compose|docker build'`; wait and tell the author if another session's heavy job runs.

## Review Focus

1. Chrome closed or extension not installed/connected → every tool says "The Star Market extension isn't connected. Open Chrome with the extension installed (see README)." within 5 s, no hang. Test in Task 7.
2. Logged out of the store site → "You're not logged in to Star Market. Log in at https://www.starmarket.com in Chrome, then try again." Test in Task 5.
3. Search with no hits (`docs` absent) → empty list and "No products found for "…"." Test in Task 4.
4. Per-pound items (`sellByWeight: "P"`) → `soldByWeight: true` with `averageWeightLb`; price stays per item. Test in Task 4.
5. A second Claude Code session starts the server while the port is taken → that server still starts MCP and `connection_status` explains another session owns the connection; no crash. Test in Task 7.

---

## File structure

```
package.json (workspaces)  tsconfig.json  tsconfig.base.json  eslint.config.js  vitest.config.ts
packages/shared/src/
  errors/      StoreMcpError, NotConnectedError, NotLoggedInError, ApiChangedError,
               BlockedRequestError, InvalidInputError, BridgeBusyError
  banners/     Banner, AlbertsonsBanner, StarMarketBanner, ShawsBanner, BannerRegistry
  domain/      Product.ts (type + strict schema), ConnectionInfo.ts
  operations/  Operation, AccountContext, SiteRequest, DirectOperation, ProductOperation,
               SearchOperation, OperationRegistry
  parsers/     productFromDoc, searchResults
  guard/       RequestGuard, denyPatterns.ts
  bridge/      messages.ts (BridgeRequest / BridgeResponse zod schemas), BRIDGE_PORT
packages/extension/
  manifest.json  build.mjs  src/
  background/  BackgroundMain.ts  BridgeConnection.ts  StoreTabLocator.ts  SearchTab.ts  RequestDispatcher.ts  TabsApi.ts
  content/     ContentMain.ts  PageFetcher.ts  AccountContextLoader.ts  ContentRuntime.ts  RateLimiter.ts
  page/        SearchResponseObserver.ts (page main world, read-only)
  popup/       popup.html  PopupView.ts
packages/server/src/
  main.ts
  bridge/      BridgeServer.ts  PendingRequests.ts  ExtensionBridge.ts (interface)
  tools/       Tool, ToolRegistry, ToolResult, ConnectionStatusTool, SearchProductsTool, GetProductTool
  mcp/         McpServerAdapter.ts
  cli/         Command, CommandRouter, ServeCommand, ExtensionPathCommand, HelpCommand
tests/  mirrors packages (tests/shared, tests/extension, tests/server), tests/fakes, tests/fixtures
```

---

### Task 1: Workspaces restructure

**Files:**

- Modify: `package.json`, `tsconfig.json`, `eslint.config.js`, `vitest.config.ts`, `.github/workflows/ci.yml`
- Create: `tsconfig.base.json`, `packages/{shared,server,extension}/package.json`, `packages/server/tsconfig.build.json`
- Remove: `tsconfig.build.json`; uninstall `playwright-core`, remove `scripts/recon.ts`

**Interfaces:**

- Produces: packages `@smsmcp/shared` (private), `star-market-shaws-mcp` (server, the published bin `star-market-shaws-mcp` → `dist/main.js`), `@smsmcp/extension` (private). Root scripts `lint`, `typecheck`, `format:check`, `test`, `build` (builds server then extension). Imports between packages use the workspace name (`@smsmcp/shared`).

- [ ] **Step 1:** Restructure; root `package.json` becomes private with `"workspaces": ["packages/*"]`. Server deps: `@modelcontextprotocol/sdk`, `zod`, `ws`, `@smsmcp/shared`. Extension dev deps: `esbuild`, `@types/chrome`. Shared deps: `zod`.
- [ ] **Step 2:** `npm install && npm run lint && npm run typecheck && npx vitest run` → existing 7 scrub tests pass.
- [ ] **Step 3:** Commit `chore: split into shared, server, and extension workspaces`.

### Task 2: Live spike with the author (throwaway)

**Files:** `spike/` (gitignored, deleted at the end); Modify: `docs/api-notes.md`

- [ ] **Step 1:** Minimal unpacked MV3 extension in `spike/`: content script on the two hosts that logs (to the page console, never to a file) where the page keeps the current store ID and customer UUID (candidates: `GET /bin/safeway/unified/userinfo`, `localStorage`/`sessionStorage` keys, non-HttpOnly cookies, `window` config in inline scripts), and runs one `pgmsearch` call via `fetch` with the `ocp-apim-subscription-key` from api-notes.
- [ ] **Step 2:** Author loads it (chrome://extensions → Developer mode → Load unpacked), opens starmarket.com logged in, then shaws.com; reports the console output (with personal values masked).
- [ ] **Step 3:** Record in `docs/api-notes.md`: source of store ID and customer UUID (names only), whether the content-script `fetch` search worked on each banner, and whether Shaw's matches Star Market. Delete `spike/`.
- [ ] **Step 4:** Commit `docs: record account-context sources and Shaw's check`. If content-script `fetch` is blocked, stop and check in with the author.

### Task 3: Shared errors, banners, domain, bridge messages

**Files:**

- Create: `packages/shared/src/errors/*.ts`, `banners/*.ts`, `domain/{Product,ConnectionInfo}.ts`, `bridge/messages.ts`, `index.ts`
- Test: `tests/shared/errors.test.ts`, `tests/shared/BannerRegistry.test.ts`, `tests/shared/messages.test.ts`

**Interfaces:**

- Produces:
  - `abstract class StoreMcpError extends Error { abstract readonly code: string; abstract userMessage(bannerName: string): string; toWire(): { code: string; detail?: string } }`; `errorFromWire(w): StoreMcpError`. Subclasses and exact messages (`{name}` = banner display name, default "Star Market"):
    - `NotConnectedError` → "The {name} extension isn't connected. Open Chrome with the extension installed (see README)."
    - `BridgeBusyError` → "Another Claude Code session is using the {name} extension right now. Close it or use that session."
    - `NotLoggedInError` → "You're not logged in to {name}. Log in at {homeUrl} in Chrome, then try again." (`homeUrl` passed in the constructor)
    - `ApiChangedError(endpoint)` → "{name}'s website changed ({endpoint}). Update the package or report it at https://github.com/swbehan/star-market-shaws-mcp/issues."
    - `BlockedRequestError(path)` → "Blocked: this tool never calls {path}."
    - `InvalidInputError(detail)` → "Invalid input: {detail}"
  - `type BannerId = "starmarket" | "shaws"`; `interface Banner { id; displayName; host; homeUrl; ownsUrl(url: URL): boolean }`; `AlbertsonsBanner` (abstract), `StarMarketBanner` (`Star Market`, `www.starmarket.com`), `ShawsBanner` (`Shaw's`, `www.shaws.com`); `BannerRegistry { get(id): Banner; forHost(host): Banner | null }`.
  - `type Product = { id; upc; name; size: string | null; price: number; regularPrice: number | null; onSale: boolean; promo: string | null; promoEnds: string | null; unitPrice: { amount: number; unit: string } | null; soldByWeight: boolean; averageWeightLb: number | null; inStock: boolean; aisle: string | null; maxQuantity: number | null; couponIds: string[] }` and `ProductSchema` (`.strict()`).
  - `type ConnectionInfo = { connected: boolean; banner: BannerId | null; storeName: string | null; storeTown: string | null; loggedIn: boolean }` and strict schema.
  - `messages.ts`: `BridgeRequestSchema = { id: string; operation: OperationName; params: unknown }`, `BridgeResponseSchema = { id; ok: true; data: unknown } | { id; ok: false; error: { code; detail? } }`, `type OperationName = "connection" | "search" | "product"`, `BRIDGE_PORT = 47823`.
- [ ] **Step 1: Failing tests:** each error's exact `userMessage`; `toWire`→`errorFromWire` round trip per subclass; `BannerRegistry.forHost("www.shaws.com")` → Shaw's, unknown host → null; `ProductSchema` rejects an object with an extra `customerId` field; request/response schemas reject unknown operations.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint. **Step 5:** Commit `feat(shared): errors, banners, domain types, bridge messages`.

### Task 4: Shared operations, parsers, and guard

Spike findings (api-notes, "Findings from the live extension test") change how calls run: direct calls for product details, while search goes through the site's own search page. Both are `Operation`s behind one interface.

**Files:**

- Create: `packages/shared/src/operations/{Operation,AccountContext,SiteRequest,DirectOperation,ProductOperation,SearchOperation,OperationRegistry}.ts`, `parsers/{productFromDoc,searchResults}.ts`, `guard/{RequestGuard,denyPatterns}.ts`
- Test: `tests/shared/productFromDoc.test.ts`, `tests/shared/searchResults.test.ts`, `tests/shared/ProductOperation.test.ts`, `tests/shared/SearchOperation.test.ts`, `tests/shared/RequestGuard.test.ts`

**Interfaces:**

- Produces:
  - `type AccountContext = { banner: Banner; storeId: string; customerId: string; zipCode: string; shopToken: string }` — extension-only; never serialized to the server; no `toJSON` (tests assert `JSON.stringify` of any bridge reply never contains its values).
  - `type SiteRequest = { method: "GET" | "POST" | "PUT" | "DELETE"; url: URL; headers: Record<string, string>; body?: unknown }`
  - `interface OperationRuntime { fetchJson(request: SiteRequest): Promise<{ status: number; body: unknown }>; loadSearchPage(url: URL, query: string): Promise<unknown> }` — implemented in the extension (Tasks 5–6); fakes in tests.
  - `interface Operation<P, R> { readonly name: OperationName; readonly paramsSchema: z.ZodType<P>; run(ctx: AccountContext, params: P, runtime: OperationRuntime): Promise<R> }`, `type OperationName = "connection" | "search" | "product"` (exported from `bridge/messages.ts`).
  - `abstract class DirectOperation<P, R> implements Operation<P, R>` — template method: `run` = `build(ctx, params)` → `RequestGuard.check` → `runtime.fetchJson` → status 401/403 → `NotLoggedInError`, other non-2xx → `ApiChangedError(name)` → `parse(body, params)`. Subclasses implement `build` and `parse` only.
  - `ProductOperation extends DirectOperation<{ productId: string }, Product>` (`GET /abs/pub/xapi/product/v2/pdpdata`, key `6c21edb7bcda4f0e918348db16147431`, params `bpn, banner, storeId, bannerId=33, includeOffer=true, pgm=abs, guest=false`; no account IDs in the URL).
  - `SearchOperation implements Operation<{ query: string; limit: number }, Product[]>` — builds `https://<host>/shop/search-results.html?q=<query>&tab=products`, calls `runtime.loadSearchPage(url, query)`, parses with `searchResults`, returns the first `limit`.
  - `productFromDoc(doc: unknown, offers: Record<string, unknown> | undefined): Product` — maps a search/catalog doc (field mapping in api-notes; `sellByWeight "P"` → `soldByWeight: true`, `averageWeightLb` from `averageWeight[0]`; ids compared as strings).
  - `searchResults(raw: unknown): Product[]` — `primaryProducts.response.docs` absent with `numFound 0` → `[]`; `primaryProducts.appCode` of `"400"` or missing `response` → `ApiChangedError("search")`.
  - `OperationRegistry { constructor(ops: Operation<unknown, unknown>[]); get(name: OperationName): Operation<unknown, unknown> }`.
  - `RequestGuard { check(ctx: AccountContext, request: SiteRequest): void }` — throws `BlockedRequestError` unless `ctx.banner.ownsUrl(url)` and no deny pattern matches. `DENY_PATTERNS`: `/checkout/i`, `/payment/i`, `/reservation/i`, `/\bslots?\b/i`, `/\/osar\//i`, `/subscriptionservice/i`, `/\/orders?\//i`, `/ciam\./i`, and any non-GET to `/ucaservice/` (store preference writes).
- [ ] **Step 1: Failing tests** (fixtures): `search-bananas.json` → products with `price`, `regularPrice`, `unitPrice`; `search-empty.json` → `[]` (Review Focus 3); a reply with `appCode "400"` and no `response` → `ApiChangedError("search")`; `search-ground-beef.json` → `sellByWeight "P"` items have `soldByWeight: true` and `averageWeightLb` (Review Focus 4); every product passes `ProductSchema`; `product.json` via `ProductOperation` with a fake runtime → one product, and the built URL has no `hhid`/`uuid`/customer values; 401 from the fake runtime → `NotLoggedInError`; `SearchOperation` asks the runtime for `/shop/search-results.html?q=bananas&tab=products` on the context's host; guard allows the product URL, blocks a shaws URL with a Star Market context, and blocks `/abs/pub/osdp/reservationservice/api/v1/reservation/slots/x`, `/checkout`, `/abs/pub/osar/snsorderorch/api/sns/x`, `POST /abs/pub/cnc/ucaservice/api/uca/customers/x/stores`.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint. **Step 5:** Commit `feat(shared): product and search operations with request guard`.

### Task 5: Extension content side

**Files:**

- Create: `packages/extension/src/content/{ContentMain,PageFetcher,AccountContextLoader,ContentRuntime,RateLimiter}.ts`, `packages/extension/src/page/SearchResponseObserver.ts` (runs in the page's main world)
- Test: `tests/extension/AccountContextLoader.test.ts`, `tests/extension/ContentMain.test.ts`, `tests/extension/RateLimiter.test.ts`, `tests/fakes/FakePageFetcher.ts`

**Interfaces:**

- Consumes: shared operations, guard, errors, banners.
- Produces:
  - `interface PageFetcher { fetchJson(request: SiteRequest): Promise<{ status: number; body: unknown }> }` (real one: same-origin `fetch`, `credentials: "include"`).
  - `AccountContextLoader { constructor(fetcher: PageFetcher, banners: BannerRegistry, host: string); load(): Promise<AccountContext> }` — `GET /bin/safeway/unified/userinfo`; reads only `shopStoreId`, `customerId`, `shopZipcode`, `SWY_SHOP_TOKEN` (zod schema with `.passthrough()` dropped to just those); any missing → `NotLoggedInError`.
  - `RateLimiter { constructor(minIntervalMs = 500, clock?); wait(): Promise<void> }`
  - `ContentMain { constructor(deps: { operations: OperationRegistry; contexts: AccountContextLoader; runtime: OperationRuntime; limiter: RateLimiter; storeName: () => { name: string; town: string } | null }); handle(request: BridgeRequest): Promise<BridgeResponse> }` — validates params (`InvalidInputError`), waits on the limiter, runs the operation, returns `{ ok: true, data }` or `{ ok: false, error: err.toWire() }`; the `connection` operation returns `ConnectionInfo` (logged in, banner, store name and town from `abStoreAddress`'s store fields only).
  - `SearchResponseObserver` (main world): wraps the page's `window.fetch` and `XMLHttpRequest` only to **read** replies whose URL path is `/abs/pub/xapi/pgmsearch/v1/search/products`, and posts `{ source: "smsmcp", query, body }` to the content script with `window.postMessage`. It never changes the page's requests.
- [ ] **Step 1: Failing tests:** context loader returns the four fields from a fake `userinfo`; missing token → `NotLoggedInError` (Review Focus 2); `ContentMain` returns parsed products for `product` with a fake fetcher serving `product.json`; bad params → error wire `InvalidInputError`; the serialized response never contains the fake `customerId`, `zipCode` or token values; limiter spaces two calls ≥ 500 ms (fake clock).
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint. **Step 5:** Commit `feat(extension): content-side runtime and account context`.

### Task 6: Extension background, search tab, manifest, popup, build

**Files:**

- Create: `packages/extension/manifest.json`, `build.mjs`, `src/background/{BackgroundMain,BridgeConnection,StoreTabLocator,SearchTab,RequestDispatcher,TabsApi}.ts`, `src/popup/{popup.html,PopupView.ts}`; the private key `*.pem` is not committed
- Modify: `.github/workflows/ci.yml` (back to root `npm run build`)
- Test: `tests/extension/RequestDispatcher.test.ts`, `tests/extension/StoreTabLocator.test.ts`, `tests/extension/SearchTab.test.ts`

**Interfaces:**

- Produces:
  - Manifest V3: name "Star Market & Shaw's for Claude", `key` (public key so the ID is fixed; ID recorded as `EXTENSION_ID` in `packages/shared/src/bridge/messages.ts`), `permissions: ["tabs", "alarms", "storage"]`, `host_permissions` only the two store hosts, content script (isolated) and `SearchResponseObserver` (`"world": "MAIN"`, `run_at: document_start`) on those hosts, background service worker, popup.
  - `interface TabsApi { query; create; update; sendMessage; onUpdated }` (thin wrapper over `chrome.tabs` so tests use a fake).
  - `StoreTabLocator { constructor(tabs: TabsApi, banners: BannerRegistry); find(): Promise<number> }` — an open store tab, preferring the active one; none → opens the last-used banner's home page in a background tab (default Star Market) and waits for load.
  - `SearchTab { constructor(tabs: TabsApi, timeoutMs = 15000); load(url: URL, query: string): Promise<unknown> }` — keeps one background tab of its own (pinned, not focused); navigates it to `url`; resolves with the observer's `body` for that `query`; timeout → `ApiChangedError("search")`. One search at a time (queue).
  - `RequestDispatcher { constructor(locator: StoreTabLocator, tabs: TabsApi, searchTab: SearchTab); handle(request: BridgeRequest): Promise<BridgeResponse> }` — forwards to the content script of a store tab; supplies `loadSearchPage` via `searchTab`; content script unreachable → `NotLoggedInError` wire error.
  - `BridgeConnection { constructor(url = `ws://127.0.0.1:${BRIDGE_PORT}`, dispatcher, socketFactory); start(): void }` — connects, reconnects every 30 s via `chrome.alarms`, answers each request.
  - Popup shows: connected to Claude Code yes/no, store tab found yes/no, logged in yes/no.
  - `build.mjs`: esbuild bundles background, content, page observer, popup into `packages/extension/dist/`, copies manifest and html.
- [ ] **Step 1:** Generate the key pair with `openssl genrsa 2048`; put the base64 public key in `manifest.json`; compute the ID and set `EXTENSION_ID`; add `*.pem` to `.gitignore` (already there).
- [ ] **Step 2: Failing tests:** locator prefers an active store tab and opens one when none exists; `SearchTab` navigates its own tab, resolves with the matching query's body, ignores bodies for other queries, times out with `ApiChangedError("search")`, and runs two searches one after the other; dispatcher maps a missing receiver to a clear error.
- [ ] **Step 3:** FAIL → **Step 4:** implement + `npm run build -w packages/extension` builds → **Step 5:** PASS + lint. **Step 6:** Commit `feat(extension): background bridge, search tab, popup, build`.

### Task 7: Server bridge

**Files:**

- Create: `packages/server/src/bridge/{ExtensionBridge,BridgeServer,PendingRequests}.ts`
- Test: `tests/server/BridgeServer.test.ts`

**Interfaces:**

- Produces:
  - `interface ExtensionBridge { call(operation: OperationName, params: unknown): Promise<unknown>; isConnected(): boolean; state(): "listening" | "port-taken" }`
  - `BridgeServer implements ExtensionBridge { constructor(opts: { port: number; allowedOrigin: string; timeoutMs?: number /* 20000 */ }); start(): Promise<void>; stop(): Promise<void> }` — listens on `127.0.0.1` only; rejects upgrades whose `Origin` ≠ `allowedOrigin`; one extension socket at a time; `call` with no socket → `NotConnectedError` immediately; port in use → `state() = "port-taken"` and calls throw `BridgeBusyError` (Review Focus 5); reply `ok:false` → `errorFromWire`; timeout → `NotConnectedError`.
  - `PendingRequests` maps request IDs to resolvers and timers.
- [ ] **Step 1: Failing tests** (real `ws` client on an ephemeral port): wrong Origin is refused; right Origin connects and `call` resolves with the reply data; no socket → `NotConnectedError` in < 100 ms (Review Focus 1); error reply → matching error class; timeout → `NotConnectedError`; second server on the same port → `port-taken`, `call` throws `BridgeBusyError`.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint. **Step 5:** Commit `feat(server): local WebSocket bridge to the extension`.

### Task 8: Server tools, MCP adapter, CLI

**Files:**

- Create: `packages/server/src/tools/*.ts`, `mcp/McpServerAdapter.ts`, `cli/*.ts`, `main.ts`
- Test: `tests/server/tools.test.ts`, `tests/server/CommandRouter.test.ts`, `tests/fakes/FakeBridge.ts`

**Interfaces:**

- Produces:
  - `type ToolResult = { text: string; data?: unknown }`
  - `interface Tool<I> { name; description; input: z.ZodType<I>; execute(input: I, bridge: ExtensionBridge): Promise<ToolResult> }`
  - `ToolRegistry { constructor(tools: Tool<unknown>[]); list(); run(name, rawInput, bridge): Promise<ToolResult> }` — input errors → "Invalid input: …"; `StoreMcpError` → `userMessage`; other → "Unexpected error." (no stack).
  - Tools (exact names): `connection_status {}` (validates reply with `ConnectionInfoSchema`; reports banner, store name and town, logged in); `search_products { query: string 1–100 chars; limit?: 1–30, default 10 }` (validates with `z.array(ProductSchema)`; zero → `No products found for "{query}".`); `get_product { product_id }`.
  - `McpServerAdapter { constructor(registry, bridge); connect(transport): Promise<void> }` (uses `McpServer.registerTool`).
  - CLI: `star-market-shaws-mcp` (no args) → serve over stdio (all logs to stderr); `extension` → prints the absolute path of the bundled extension folder and the three "Load unpacked" steps; `--help`.
  - `main.ts` builds the object graph.
- [ ] **Step 1: Failing tests:** tool names are exactly the three; `search_products` maps a `NotConnectedError` to its message; zero-result message; a reply containing an extra `customerId` field is rejected as `ApiChangedError` (privacy rule); `CommandRouter` routes no args → serve, `extension`, `--help`, unknown → help + exit 1.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint + `npm run build`. **Step 5:** Commit `feat(server): MCP tools and CLI`.

### Task 9: Docs, smoke test with the author, PR

**Files:** `README.md`, `docs/{ARCHITECTURE,ADDING-A-TOOL,ADDING-A-STORE,PRIVACY,CONTRIBUTING}.md`, `AGENTS.md` (update for the three packages)

- [ ] **Step 1:** Write docs. README: what it is, can/can't, setup (1. `npm i -g star-market-shaws-mcp` or `npx`, 2. `npx star-market-shaws-mcp extension` → Load unpacked, 3. `claude mcp add star-market -- npx -y star-market-shaws-mcp`, 4. log in at starmarket.com, 5. ask Claude), privacy summary, not-affiliated and terms note, alternative (Claude in Chrome). PRIVACY: exactly what crosses to Claude and what stays in Chrome. ARCHITECTURE: diagram of Claude Code → server → WebSocket → extension → store tab.
- [ ] **Step 2:** Manual smoke with the author (heavy-job check first): build, load unpacked, `claude mcp add` pointing at the local build, then in Claude Code: `connection_status`, search "bananas", `get_product`; close Chrome and confirm the not-connected message; repeat on shaws.com.
- [ ] **Step 3:** Commit `docs: setup, privacy, architecture, and contributor guides`; push the branch, open a PR, watch CI with `gh run watch`; check in with the author to close Phase 1.
