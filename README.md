# star-market-shaws-mcp

Let Claude help with your Star Market or Shaw's grocery order. Claude can search your
store, compare prices and unit prices, fill your online cart, and clip the coupons that
match it. **It never checks out.** You review the cart and place the
order yourself, or use it as a shopping list.

Not affiliated with Albertsons, Star Market or Shaw's. See [Terms and risk](#terms-and-risk).

## What it can and can't do

| Can                                               | Can't, ever                                            |
| ------------------------------------------------- | ------------------------------------------------------ |
| Search products at your chosen store              | Place an order or pick a pickup/delivery slot          |
| Show price, sale price, unit price, size, stock   | Touch payment                                          |
| Look up one product's details                     | See your password (you log in on the store's own site) |
| Check that it's connected and you're logged in    | Send anything anywhere except the store's own website  |
| Read your cart and add, change or remove items    | Change your store or delivery/pickup choice            |
| List coupons and clip ones for items in your cart | Clip coupons in bulk, or for items not in your cart    |
| Estimate what an order would cost                 |                                                        |

Claude leaves items you added yourself alone unless you ask it to change them.

Coming next: a packaged release (Phase 4).

### Tools

| Tool                | What it does                                                     |
| ------------------- | ---------------------------------------------------------------- |
| `connection_status` | Is the extension connected, which store, are you logged in       |
| `search_products`   | Search your store (`query`, optional `limit` 1–30)               |
| `get_product`       | Details for one product by the id from a search                  |
| `get_cart`          | Your whole cart, who added each item, and the store's totals     |
| `add_to_cart`       | Add a product that isn't in the cart yet (`quantity` 1–99)       |
| `update_cart_item`  | Set a cart item's quantity                                       |
| `remove_from_cart`  | Remove a cart item                                               |
| `list_coupons`      | Coupons for some products (`product_ids`) or by search (`query`) |
| `clip_coupons`      | Clip up to 10 coupons for items already in the cart              |
| `estimate_order`    | Estimate the cost of items and coupons, without adding them      |

For items sold by weight, the quantity counts pieces; the cart shows the estimated weight.

`clip_coupons` clips only coupons that cover a product in your cart, never in bulk. It
clips about one coupon per second. `estimate_order` is plain arithmetic on prices and
coupon values; it sends nothing to the store except the lookups for those products.

### Plan an order

The `plan_my_order` prompt walks Claude through a whole order. In Claude Code, type
`/mcp__star-market__plan_my_order` (the name after `mcp__` is the one you gave in
`claude mcp add`). It asks for a list or meals, how long it should last, how many people
are eating and an optional budget. Claude then checks your cart, searches prices, finds
coupons, and shows a proposed cart with a cost breakdown. It stops there and waits for
your yes. Only then does it add the items, clip the matching coupons and show the store's
final totals. It never checks out.

### Read-only mode

To try it without letting Claude change your cart, add the server with
`STORE_MCP_READ_ONLY=1`:

```sh
claude mcp add star-market -e STORE_MCP_READ_ONLY=1 -- node "$PWD/packages/server/dist/main.js"
```

Search, product details, coupon lists, estimates and `get_cart` work. The four tools that
change your account (the three cart-changing tools and `clip_coupons`) aren't offered to
Claude at all, and `connection_status` says read-only mode is on, so Claude can tell you
what it can and can't do. `plan_my_order` still plans and estimates, then gives you a shopping list and the
coupons to clip, so you can fill the cart on the site yourself.

## How it works

Two small pieces run on your computer:

1. **A Chrome extension.** It makes requests from inside your own logged-in store tab, the
   same requests the website makes when you click around.
2. **An MCP server** that Claude Code starts. It talks to the extension over a local
   connection (`127.0.0.1`, never the internet) and accepts only this extension.

No passwords, no browser automation, no cloud service. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Setup

You need Node 22 or newer, Chrome, Claude Code, and a Star Market or Shaw's account.

It isn't on npm yet, so for now install from source:

```sh
git clone https://github.com/swbehan/star-market-shaws-mcp.git
cd star-market-shaws-mcp
npm install
npm run build
```

1. **Load the extension.** Run `node packages/server/dist/main.js extension-path` to see
   the folder. In Chrome open `chrome://extensions`, turn on **Developer mode**, click
   **Load unpacked**, and choose that folder.
2. **Add the server to Claude Code:**
   ```sh
   claude mcp add star-market -- node "$PWD/packages/server/dist/main.js"
   ```
3. **Log in** at [starmarket.com](https://www.starmarket.com/) or
   [shaws.com](https://www.shaws.com/) in that Chrome, and pick your store there if you
   haven't. Leave a store tab open.
4. **Ask Claude**, for example: "Check my Star Market connection, then find the cheapest
   bananas per pound."

The extension's toolbar popup shows whether it's connected.

When search runs, the extension opens a pinned background tab on the store's search page
and reads the results the page loads. It reuses that tab.

## Privacy

Only product, price, coupon and cart information goes to Claude: names, prices, sizes,
stock, coupon details, cart lines and totals, and your store's public name and town. Your
name, email, address, ZIP code, customer IDs, clip IDs and login token stay inside the
extension. Details:
[docs/PRIVACY.md](docs/PRIVACY.md).

## Terms and risk

This uses the store website's own requests from your own browser, at a gentle pace: each
tool call starts at least half a second after the last one, and coupon clips are at least
one second apart. After that wait, one call may send a few requests back to back (for
example reading the cart, looking up its products' coupons in batches, and reading the
coupon list before clipping). It doesn't try to get around the site's bot protection. Still, automated use may be against the store's terms of use, and the
website can change at any time and break this. Use it at your own risk.

If you'd rather not install anything, Claude in Chrome can browse the store site for you
directly.

## Contributing

See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) and [AGENTS.md](AGENTS.md). Guides:
[adding a tool](docs/ADDING-A-TOOL.md), [adding a store](docs/ADDING-A-STORE.md).

## License

MIT
