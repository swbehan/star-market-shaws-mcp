# Architecture

```
Claude Code ──stdio (MCP)──▶ MCP server (Node) ──WebSocket 127.0.0.1:47823──▶ Chrome extension
                                                                              │
                                                       background worker ◀────┘
                                                              │ chrome.tabs.sendMessage
                                                              ▼
                                               content script in your store tab
                                                              │ same-origin fetch, your cookies
                                                              ▼
                                                 www.starmarket.com / www.shaws.com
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

## A tool call, end to end

1. Claude calls `search_products {query: "bananas"}`.
2. `McpServerAdapter` hands it to `ToolRegistry`, which validates input and runs
   `SearchProductsTool`.
3. The tool calls `bridge.call("search", {query, limit})`. `BridgeServer` sends a
   `BridgeRequest` with an id over the WebSocket and waits (20 s timeout).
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
  the public `key` in its manifest.
- Only one server can own the port. A second Claude Code session reports
  "Another Claude Code session…" instead of fighting over it, and takes the port over
  within a few seconds once the first session closes.
- The extension never opens a store tab on its own for direct calls: which store you shop
  at is yours to show, by having starmarket.com or shaws.com open. With none open, tools
  say so.
- The search tab is pinned and reused, also after Chrome restarts the extension's worker.
  A search gives up after 15 s; any call gives up after 20 s with "didn't answer in time".
- The server sends a heartbeat every 20 s; the extension reconnects every 30 s through
  `chrome.alarms`, since Chrome may stop an idle service worker.

## Cart

- Cart calls run in the store tab like product calls, with your login token and the cart
  service's public key added by the extension. Changing or removing a line reads the cart
  first, because the site addresses lines by an entry id only the cart knows
  (`CartLineOperation`).
- The site caps a quantity above an item's limit instead of refusing it; the tools compare
  the quantity they asked for with the one they got and say so.
- `AddedItemsStore` keeps the product ids Claude added in `added-items.json` in the config
  folder. `update_cart_item` and `remove_from_cart` need `user_asked: true` for anything
  else. Every cart reply drops ids that are no longer in the cart, so an item you add back yourself counts as yours.
- Read-only mode (`STORE_MCP_READ_ONLY=1`): every tool with `writes: true` is refused by
  `ToolRegistry` before it reaches the bridge.
- `RequestGuard` also refuses writes to `/cart/preferences` (the cart's store and service
  type) and any checkout, order or payment path under the cart service.
