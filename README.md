# star-market-shaws-mcp

Let Claude Code search Star Market, clip matching coupons and fill your online cart.
**It never checks out.** You review the cart and place the order yourself, or use it as a
shopping list.

A Chrome extension makes the requests from your own logged-in store tab. Claude Code talks
to it through a small MCP server on your computer. No passwords, no cloud service.

## Quick start

You need Chrome, Claude Code and a Star Market account.

1. Check that `node -v` says 22 or newer.
2. Run `npx -y star-market-shaws-mcp extension-path`. In Chrome, open
   `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the
   folder it printed.
3. Run `claude mcp add star-market -- npx -y star-market-shaws-mcp`
4. Start Claude Code, then click the extension's toolbar icon (puzzle-piece menu, or pin
   it). It should say "Connected to Claude Code".
5. Log in at [starmarket.com](https://www.starmarket.com/) in that Chrome, and leave the tab
   open.
6. Ask Claude: "Check my Star Market connection, then find the cheapest bananas per pound."

Something not working? See [Setup and troubleshooting][setup].

## What it can and can't do

| Can                                               | Can't, ever                                            |
| ------------------------------------------------- | ------------------------------------------------------ |
| Search products at your store                     | Place an order or pick a pickup or delivery slot       |
| Show price, sale price, unit price, size, stock   | Touch payment                                          |
| Read your cart and add, change or remove items    | See your password (you log in on the store's own site) |
| List coupons and clip ones for items in your cart | Send anything anywhere except the store's own website  |
| Estimate what an order would cost                 | Change your store or your delivery or pickup choice    |

Claude leaves items you added yourself alone unless you ask it to change them. To keep
Claude from changing your cart at all, use [read-only mode][setup-readonly].

### Tools

| Tool                | What it does                                                     |
| ------------------- | ---------------------------------------------------------------- |
| `connection_status` | Is the extension connected, which store, are you logged in       |
| `search_products`   | Search your store (`query`, optional `limit` 1–30)               |
| `get_product`       | Details for one product by the id from a search                  |
| `get_cart`          | Your whole cart, who added each item, and the store's totals     |
| `add_to_cart`       | Add a product that isn't in the cart yet (`quantity` 1–99)       |
| `update_cart_item`  | Set the quantity of a product on one cart line                   |
| `remove_from_cart`  | Remove a product on one cart line                                |
| `list_coupons`      | Coupons for some products (`product_ids`) or by search (`query`) |
| `clip_coupons`      | Clip up to 10 coupons for items already in the cart              |
| `estimate_order`    | Estimate the cost of items and coupons, without adding them      |

For items sold by weight, the quantity counts pieces; the cart shows the estimated weight.
`clip_coupons` never clips in bulk. `estimate_order` is plain arithmetic and changes
nothing.

### Plan an order

In Claude Code, type `/mcp__star-market__plan_my_order`. Claude asks for a list or meals,
how long it should last, how many people are eating and an optional budget. It shows a
proposed cart with a cost breakdown and waits for your yes. Only then does it add the
items and clip the matching coupons.

## Documentation

| Doc                                    | What it covers                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| [docs/SETUP.md][setup]                 | Install, config folder, read-only mode, updating, uninstalling, troubleshooting |
| [docs/PRIVACY.md][privacy]             | What reaches Claude, what stays in Chrome, what is stored                       |
| [docs/ARCHITECTURE.md][architecture]   | How the server, the extension and the store tab fit together                    |
| [docs/CONTRIBUTING.md][contributing]   | Building from source, checks, commits and releases                              |
| [docs/ADDING-A-TOOL.md][adding-tool]   | Step by step: a new tool Claude can call                                        |
| [docs/ADDING-A-STORE.md][adding-store] | Step by step: a new store, or turning one on                                    |
| [docs/api-notes.md][api-notes]         | The store website's own requests, as recorded                                   |
| [CHANGELOG.md][changelog]              | What changed in each release                                                    |
| [SECURITY.md][security]                | How to report a security problem, and the local connection's known limits       |
| [AGENTS.md][agents]                    | Code rules, and what this server must never do                                  |

## Known limitations and future work

- Star Market only. Shaw's is planned for a later version.
- Chrome only, and Claude Code only.
- You load the extension with **Load unpacked**; it isn't in the Chrome Web Store.
- It uses the store website's own requests, so a change to the site can break it.

## Terms and risk

Not affiliated with Albertsons, Star Market or Shaw's.

This uses the store website's own requests from your own browser, at a gentle pace: tool
calls at least half a second apart, coupon clips at least a second apart. It doesn't try
to get around the site's bot protection. Still, automated use may be against the store's
terms of use, and the site can change at any time and break this. Use it at your own risk.

If you'd rather not install anything, Claude in Chrome can browse the store site for you.

## AI use disclosure

Built with Claude Code (Anthropic). Sean directed the design, decided the safety rules and
reviewed every change; Claude wrote most of the code and docs.

## License

MIT, see [LICENSE][license].

[setup]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/docs/SETUP.md
[setup-readonly]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/docs/SETUP.md#read-only-mode
[privacy]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/docs/PRIVACY.md
[architecture]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/docs/ARCHITECTURE.md
[contributing]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/docs/CONTRIBUTING.md
[adding-tool]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/docs/ADDING-A-TOOL.md
[adding-store]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/docs/ADDING-A-STORE.md
[api-notes]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/docs/api-notes.md
[changelog]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/CHANGELOG.md
[security]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/SECURITY.md
[agents]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/AGENTS.md
[license]: https://github.com/swbehan/star-market-shaws-mcp/blob/main/LICENSE
