# Privacy

What reaches Claude, what stays in Chrome, and what is stored on your computer.

The short version: Claude sees groceries and prices. Your identity stays in Chrome.

## What reaches Claude

Everything a tool returns, and nothing else:

- Products: id, UPC, name, size, price, regular price, sale flag and text, sale end date,
  unit price, sold-by-weight and average weight, stock, aisle, purchase limit, linked
  coupon ids.
- Cart: for each line the product id, UPC, name, quantity, price, regular price, line
  total, sold-by-weight and estimated weight, whether it's available, whether Claude
  or you added it, and its savings (each with the coupon or promotion id, kind `coupon` or
  `promotion`, text, amount, and whether it's clipped); plus the store's totals (regular,
  savings, estimated, with fees).
- Coupons: coupon id, name, description, value text, program (manufacturer, store or
  "for U"), end date, minimum quantity, whether it's clipped, and the ids of the products
  it covers. "for U" coupons are personalized by the store, so which ones you see says a
  little about what you buy. A clip result says clipped, already clipped, refused (with the store's
  reason) or not in the cart.
- Connection status: whether the extension is connected, which store's site, your store's public town name, and whether you're logged in.
- Error messages, which never include account data.

The server checks every reply from the extension against strict schemas. A reply with any
field not listed above is rejected, so a bug in the extension can't leak extra data
through it.

## What stays in Chrome

To make requests, the extension reads five values from the store site's own account
endpoint: your store id, customer id, ZIP code, delivery/pickup choice and session
token. They are kept in
memory in the store tab, used only in requests to the store's own website, and never
sent to the server. The extension doesn't read your name, email, phone, address or
loyalty card number.

To clip a coupon, the extension also uses the site's clip ids, the coupon client id and
secret, and your login token. The client id and secret are public values the store page
holds for every visitor; a small script in the page reads them and hands them to the
extension. None of these go to Claude or the server.

## What is never asked for or stored

- Your password. You log in on the store's site yourself.
- Your home address or ZIP code. The store you already chose on your account is used.
- The server writes two things in the [config folder](SETUP.md#the-config-folder), and
  nothing else:
  - `added-items.json`, readable only by you. It lists the product ids Claude added to
    each store's cart, like `{"starmarket":["970004172"]}`, so Claude can tell its items
    from yours.
  - `extension/`, a copy of the Chrome extension, written when you run `extension-path`.
- No logs with personal data, no telemetry, no analytics. The extension talks only to the
  store's website, from your store tab, and to the server over the local `127.0.0.1`
  connection. The server talks only to Claude Code and the extension. A program already
  on your computer can pose as either end; see
  [Known limitations](../SECURITY.md#known-limitations).
- When Claude Code starts the server, `npx` contacts the npm registry
  (`registry.npmjs.org` unless you set another) to check for a newer version. That is npm, not this server.

## Extension permissions

- `alarms`: to reconnect to the server.
- Access to `www.starmarket.com` only.

No `tabs`, `cookies`, `storage`, `history` or all-sites permission.

## Reporting a problem

If you find personal data anywhere it shouldn't be, please report it as described in
[SECURITY.md](../SECURITY.md), without pasting the data itself.
