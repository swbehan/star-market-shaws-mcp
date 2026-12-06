# Architecture

How the MCP server, the Chrome extension and your store tab fit together, and how a tool call flows through them.

```
Claude Code ──stdio (MCP)──▶ MCP server (Node) ──WebSocket 127.0.0.1:47823──▶ Chrome extension
                                                                              │
                                                       background worker ◀────┘
                                                              │ chrome.tabs.sendMessage
                                                              ▼
                                               content script in your store tab
                                                              │ same-origin fetch, your cookies
                                                              ▼
                                                       www.starmarket.com
```

## Why a browser extension

The store sits behind bot protection that blocks automated browsers at sign-in. Requests
made from the user's own logged-in tab work, because they are ordinary website requests.
So the code that talks to the store runs in that tab, and the server only relays.

Search is special: the site's search request carries a value computed by its own page
code. We don't reproduce it. The extension opens the site's search results page in a
background tab, and a small read-only script in that page passes along the reply the page
receives (`SearchResponseObserver`).

## Packages

| Package              | What it holds                                                                                                                                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared`    | Everything both sides agree on: the message format, product schema, errors, banners (stores), site operations, parsers, and the request guard |
| `packages/server`    | The MCP server and CLI: tools, MCP adapter, WebSocket bridge                                                                                  |
| `packages/extension` | The Chrome extension: background worker, content script, page script, popup                                                                   |

`shared` is bundled into both; it is not published on its own.

## Stores

Each store is a `Banner` class in `packages/shared/src/banners/`, with an id, a name, a
host and an `enabled` flag. Star Market is on. Shaw's is in the code but off
(`enabled = false`) until its cart and coupons have been checked live.

- `supportedBanners()` returns only the enabled stores. The server and the extension use
  it, so neither treats shaws.com as a store.
- `allBanners()` returns every store, enabled or not, for tests and for store ids already
  saved in `added-items.json`.
- The extension's `manifest.json` asks for the enabled stores' hosts only. A test
  (`tests/extension/manifest.test.ts`) fails if the two lists differ.

Turning a store on is in [ADDING-A-STORE.md](ADDING-A-STORE.md#turning-a-store-on).

## A tool call, end to end

1. Claude calls `search_products {query: "bananas"}`.
2. `McpServerAdapter` hands it to `ToolRegistry`, which validates input and runs
   `SearchProductsTool`.
3. The tool calls `bridge.call("search", {query, limit})`. `BridgeServer` sends a
   `BridgeRequest` with an id over the WebSocket and waits (20 s timeout; 60 s for `clip`, which paces its clips a second apart).
4. The extension's `RequestDispatcher` finds a store tab (`StoreTabLocator`) and forwards
   the request to its content script.
5. `ContentMain` loads the account context (store id etc., which stays in the tab),
   rate-limits, looks up the operation in `OperationRegistry`, and runs it.
   `RequestGuard` checks every URL first and refuses checkout, payment, slot and order
   paths.
6. The operation's parser turns the site's reply into `Product` objects
   (`ProductSchema`, strict: unknown fields are rejected).
7. The reply goes back the same way; the server validates it again and the tool formats
   text for Claude.

Errors are classes (`StoreMcpError` subclasses). Each one crosses the WebSocket as a
`{code, detail}` and renders its own message for the user.

## Connection details

- The server listens on `127.0.0.1` only and accepts only the origin
  `chrome-extension://agloejpmcenipjbbcgnmhlalcammhcgm`. The extension's ID is fixed by
  the public `key` in its manifest. What this check does and doesn't stop is in
  [Known limitations](../SECURITY.md#known-limitations).
- The server exits when Claude Code closes its stdin, so the port is free for the next
  session.
- Only one server can own the port. A second Claude Code session reports
  "Another Claude Code session…" instead of fighting over it, and takes the port over
  within a few seconds once the first session closes.
- The extension never opens a store tab on its own for direct calls: which store you shop
  at is yours to show, by having starmarket.com open. With none open, tools
  say so.
- The search tab is pinned and reused, also after Chrome restarts the extension's worker.
  A search gives up after 15 s; any call gives up after 20 s (a clip after 60 s) with "didn't answer in time".
- The server sends a heartbeat every 20 s; the extension reconnects every 30 s through
  `chrome.alarms`, since Chrome may stop an idle service worker.

## Cart

- Cart calls run in the store tab like product calls, with your login token and the cart
  service's public key added by the extension.
- `update_cart_item` and `remove_from_cart` read the cart first (`cartWriteCheck`). They
  change nothing, and say so plainly, when the product isn't in the cart, is on more than
  one line, or was added by the user and `user_asked` isn't `true`.
- The site addresses a line by an entry id only the cart knows, so the change itself reads
  the cart again for it (`CartLineOperation`).
- The site caps a quantity above an item's limit instead of refusing it; the tools compare
  the quantity they asked for with the one they got and say so.
- `AddedItemsStore` keeps the product ids Claude added in `added-items.json` in the config
  folder, per store. Every cart reply drops ids that are no longer in the cart, so an item you add back yourself counts as yours.
- [Read-only mode](SETUP.md#read-only-mode): `ToolRegistry.list()` leaves out every tool
  with `writes: true`, so Claude isn't offered them, and `connection_status` says the mode
  is on. A write tool called by name anyway is still refused before it reaches the bridge.
- `RequestGuard` also refuses writes to `/cart/preferences` (the cart's store and service
  type) and any checkout, order or payment path under the cart service.

## Coupons and clipping

- `list_coupons` and `estimate_order` read coupons. A coupon's link to products comes from
  product data (`ProductCouponsOperation`, batched), since the coupon list itself doesn't
  say which products a coupon covers. The coupon list gives each coupon's program and
  clipped state.
- Clipping is a direct call from the store tab (`ClipOperation`). The extension builds
  the headers itself: the coupon client id and secret, your login token, and a few fixed
  values. The coupon client lives in the page's own config, which a content script can't
  read. So a small script in the page (`CouponClientResponder`) answers a `postMessage`
  from the content script (`CouponClientRequester`) with the public id and secret. It
  changes nothing, and gives up after 2 s.
- The clip flow, for up to 10 coupon ids:
  1. Read the cart.
  2. Ask for the coupons of the cart's products, in batches of 30 (product-coupons). An
     empty cart skips this.
  3. Read the coupon list for each coupon's program and clipped state, but only if some
     requested coupon is linked to a cart product.
  4. For each coupon: check it is linked to a cart product, wait on the clip pacer
     (1000 ms), then send one clip request. A coupon not linked is reported as
     `not-in-cart` and never sent. One already clipped is skipped.
- The clip pacer is its own `RateLimiter`, apart from the one every request waits for.
  Operations that make several paced requests call `runtime.pace()` before each.
- Clip refusals come back from the site as HTTP 200 with an error code per item; the
  operation turns them into a `refused` result with the store's reason.
- `RequestGuard` refuses every path under `/j4u/` except `.../j4u/api/offers/clip`. The
  guard checks only the path, so it allows any method there; `ClipOperation` only sends
  `POST`.
- `estimate_order` is a pure calculator in the server (`estimateOrder`). It takes the
  items and coupons from product data, counts each item's best coupon, and lists coupons
  whose value it can't read exactly as not counted. An item sold by the pound is priced at
  its average weight, and the line says so; an out-of-stock item is shown without a price
  and left out of the totals. It writes nothing. The store's cart totals are the final
  numbers.

## Prompts

An MCP prompt is a canned set of instructions the user starts, such as
`plan_my_order`. Each is a `Prompt` class (`packages/server/src/prompts/`) with a name,
arguments and `render()`. `McpServerAdapter` registers them next to the tools, and
`main.ts` lists them. `plan_my_order` tells Claude to propose a cart and cost breakdown
first, and not to add items or clip coupons until the user says yes.
