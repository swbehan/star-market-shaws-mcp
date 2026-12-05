# Phase 1: Extension Bridge Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A read-only version that works end to end: Claude Code calls `connection_status`, `search_products` and `get_product`; the MCP server forwards each call to a Chrome extension, which runs the site call inside the user's logged-in Star Market or Shaw's tab and returns only product data.

**Architecture:** npm workspaces with three packages. `shared` holds what both sides need: errors, banners, endpoint classes (build request, validate, parse to clean domain types), the request guard, and the bridge message schemas. `extension` (Manifest V3) finds or opens the store tab, loads the account context (store ID and account IDs, which never leave the extension), runs endpoints through the guard with `fetch` from the content script, and talks to the server over a WebSocket. `server` hosts that WebSocket on `127.0.0.1`, accepts only the extension's origin, validates every reply against strict schemas, and exposes the MCP tools.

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
  endpoints/   Endpoint, EndpointKind, AccountContext (type), SearchEndpoint, ProductEndpoint,
               EndpointRegistry
  guard/       RequestGuard, denyPatterns.ts
  bridge/      messages.ts (BridgeRequest / BridgeResponse zod schemas), BRIDGE_PORT
packages/extension/
  manifest.json  build.mjs  src/
  background/  BackgroundMain.ts  BridgeConnection.ts  StoreTabLocator.ts  RequestDispatcher.ts
  content/     ContentMain.ts  PageFetcher.ts  AccountContextLoader.ts  EndpointRunner.ts  RateLimiter.ts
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
  - `messages.ts`: `BridgeRequestSchema = { id: string; endpoint: EndpointName; params: unknown }`, `BridgeResponseSchema = { id; ok: true; data: unknown } | { id; ok: false; error: { code; detail? } }`, `type EndpointName = "connection" | "search" | "product"`, `BRIDGE_PORT = 47823`.
- [ ] **Step 1: Failing tests:** each error's exact `userMessage`; `toWire`→`errorFromWire` round trip per subclass; `BannerRegistry.forHost("www.shaws.com")` → Shaw's, unknown host → null; `ProductSchema` rejects an object with an extra `customerId` field; request/response schemas reject unknown endpoints.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint. **Step 5:** Commit `feat(shared): errors, banners, domain types, bridge messages`.

### Task 4: Shared endpoints and guard

**Files:**

- Create: `packages/shared/src/endpoints/{Endpoint,EndpointKind,AccountContext,SearchEndpoint,ProductEndpoint,EndpointRegistry}.ts`, `guard/{RequestGuard,denyPatterns}.ts`
- Test: `tests/shared/SearchEndpoint.test.ts`, `tests/shared/ProductEndpoint.test.ts`, `tests/shared/RequestGuard.test.ts`

**Interfaces:**

- Produces:
  - `type AccountContext = { banner: Banner; storeId: string; customerUuid: string | null }` (extension-only; never serialized to the server).
  - `type SiteRequest = { method: "GET" | "POST" | "PUT" | "DELETE"; url: URL; headers: Record<string, string>; body?: unknown }`
  - `abstract class Endpoint<P, R> { abstract readonly name: EndpointName; abstract readonly kind: EndpointKind; abstract readonly paramsSchema: z.ZodType<P>; abstract build(ctx: AccountContext, params: P): SiteRequest; abstract parse(raw: unknown, params: P): R }` — `parse` throws `ApiChangedError(name)` on shape mismatch.
  - `SearchEndpoint` (`search`, params `{ query: string; limit: number }`, `GET /abs/pub/xapi/pgmsearch/v1/search/products` with `q, rows=limit, start=0, storeid, banner, channel=instore, includeOffer=true`, header `ocp-apim-subscription-key` from api-notes; returns `Product[]`, `couponIds` from `offersData.upcs[upc].offers` keys when present).
  - `ProductEndpoint` (`product`, params `{ productId }`, `GET /abs/pub/xapi/product/v2/pdpdata`; returns `Product`; zero docs → `InvalidInputError("no product with id …")`).
  - `EndpointRegistry { get(name: EndpointName): Endpoint<unknown, unknown> }`.
  - `RequestGuard { check(ctx: AccountContext, request: SiteRequest): void }` — throws `BlockedRequestError` unless `ctx.banner.ownsUrl(url)` and no deny pattern matches. `DENY_PATTERNS` (from api-notes): `/checkout/i`, `/payment/i`, `/reservation/i`, `/slots?\b/i`, `/\/osar\//i`, `/subscriptionservice/i`, `/\/order(s)?\//i`, `/ucaservice\/.*\/stores/i` for non-GET, `/ciam\./i`.
- [ ] **Step 1: Failing tests** (fixtures): `search-bananas.json` → 5 products, first has `price`, `regularPrice`, `unitPrice`; `search-empty.json` → `[]` (Review Focus 3); `search-ground-beef.json` → items with `sellByWeight "P"` have `soldByWeight: true`, `averageWeightLb` set (Review Focus 4); every parsed product passes `ProductSchema`; `product.json` → one product; malformed input → `ApiChangedError("search")`; `build` puts storeid/banner/limit in the URL and never adds account IDs; guard allows the search URL, blocks a shaws URL with a Star Market context, blocks each deny pattern sample (`/abs/pub/osdp/reservationservice/api/v1/reservation/slots/x`, `/checkout`, `/abs/pub/osar/snsorderorch/api/sns/x`, `POST /abs/pub/cnc/ucaservice/api/uca/customers/x/stores`).
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint. **Step 5:** Commit `feat(shared): search and product endpoints with request guard`.

### Task 5: Extension content side

**Files:**

- Create: `packages/extension/src/content/{ContentMain,PageFetcher,AccountContextLoader,EndpointRunner,RateLimiter}.ts`
- Test: `tests/extension/EndpointRunner.test.ts`, `tests/extension/AccountContextLoader.test.ts`, `tests/fakes/FakePageFetcher.ts`

**Interfaces:**

- Consumes: shared endpoints, guard, errors, banners.
- Produces:
  - `interface PageFetcher { fetchJson(request: SiteRequest): Promise<{ status: number; body: unknown }> }` (real one uses `fetch` with `credentials: "include"`).
  - `AccountContextLoader { constructor(fetcher: PageFetcher, banners: BannerRegistry, location: Location); load(): Promise<AccountContext> }` — uses the sources found in Task 2; logged out → `NotLoggedInError`.
  - `RateLimiter { constructor(minIntervalMs = 500, clock?); wait(): Promise<void> }`
  - `EndpointRunner { constructor(deps: { endpoints: EndpointRegistry; guard: RequestGuard; fetcher: PageFetcher; contexts: AccountContextLoader; limiter: RateLimiter }); run(name: EndpointName, rawParams: unknown): Promise<unknown> }` — validate params (`InvalidInputError`) → load context → build → guard → limiter → fetch → 401/403 → `NotLoggedInError`; other non-2xx → `ApiChangedError` → parse.
  - `ContentMain`: listens to `chrome.runtime.onMessage`, answers with `BridgeResponse` (`errors` via `toWire()`); `connection` endpoint returns `ConnectionInfo` built from the context.
- [ ] **Step 1: Failing tests:** runner returns parsed products from a fake fetcher serving the fixture; a blocked URL never reaches the fetcher; 401 → `NotLoggedInError` (Review Focus 2); 500 → `ApiChangedError`; bad params → `InvalidInputError`; limiter spaces two calls ≥ 500 ms (fake clock); context loader logged-out case → `NotLoggedInError`.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS + lint. **Step 5:** Commit `feat(extension): content-side endpoint runner`.

### Task 6: Extension background, manifest, popup, build

**Files:**

- Create: `packages/extension/manifest.json`, `build.mjs`, `src/background/{BackgroundMain,BridgeConnection,StoreTabLocator,RequestDispatcher}.ts`, `src/popup/{popup.html,PopupView.ts}`, `packages/extension/key.pem` is **not** committed (only the public key in the manifest)
- Test: `tests/extension/RequestDispatcher.test.ts`, `tests/extension/StoreTabLocator.test.ts`

**Interfaces:**

- Produces:
  - Manifest V3: `name` "Star Market & Shaw's for Claude", `key` (public key so the ID is fixed; ID recorded as `EXTENSION_ID` in `packages/shared/src/bridge/messages.ts`), `permissions: ["tabs", "alarms", "storage"]`, `host_permissions` only the two store hosts, content script on those hosts, background service worker, popup.
  - `interface TabsApi { query(...); create(...); sendMessage(tabId, msg) }` (thin wrapper over `chrome.tabs` so tests use a fake).
  - `StoreTabLocator { constructor(tabs: TabsApi, banners: BannerRegistry); find(): Promise<number> }` — most recently active store tab; none → opens `homeUrl` of the last-used banner (default Star Market) in a background tab and waits for load.
  - `RequestDispatcher { constructor(locator, tabs); handle(request: BridgeRequest): Promise<BridgeResponse> }` — forwards to the content script; content script unreachable → `NotLoggedInError`/error per Task 5.
  - `BridgeConnection { constructor(url = `ws://127.0.0.1:${BRIDGE_PORT}`, dispatcher, socketFactory); start(): void }` — connects, reconnects every 30 s via `chrome.alarms`, answers each request.
  - Popup shows: connected to Claude Code yes/no, store site tab found yes/no.
  - `build.mjs`: esbuild bundles `background`, `content`, `popup` to `packages/extension/dist/`, copies manifest and html.
- [ ] **Step 1:** Generate the key pair with `openssl genrsa 2048`; put the base64 public key in `manifest.json`; compute the ID and set `EXTENSION_ID`; add `*.pem` to `.gitignore`.
- [ ] **Step 2: Failing tests:** locator prefers an active store tab, opens one when none exists; dispatcher wraps content replies and maps a missing receiver to a clear error.
- [ ] **Step 3:** FAIL → **Step 4:** implement + `node packages/extension/build.mjs` builds → **Step 5:** PASS + lint. **Step 6:** Commit `feat(extension): background bridge, tab locator, popup, build`.

### Task 7: Server bridge

**Files:**

- Create: `packages/server/src/bridge/{ExtensionBridge,BridgeServer,PendingRequests}.ts`
- Test: `tests/server/BridgeServer.test.ts`

**Interfaces:**

- Produces:
  - `interface ExtensionBridge { call(endpoint: EndpointName, params: unknown): Promise<unknown>; isConnected(): boolean; state(): "listening" | "port-taken" }`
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
