# Privacy

The short version: Claude sees groceries and prices. Your identity stays in Chrome.

## What reaches Claude

Everything a tool returns, and nothing else:

- Products: id, UPC, name, size, price, regular price, sale flag and text, sale end date,
  unit price, sold-by-weight and average weight, stock, aisle, purchase limit, linked
  coupon ids.
- Connection status: whether the extension is connected, which site (Star Market or
  Shaw's), your store's public town name, and whether you're logged in.
- Error messages, which never include account data.

The server checks every reply from the extension against strict schemas. A reply with any
field not listed above is rejected, so a bug in the extension can't leak extra data
through it.

## What stays in Chrome

To make requests, the extension reads four values from the store site's own account
endpoint: your store id, customer id, ZIP code and session token. They are kept in
memory in the store tab, used only in requests to the store's own website, and never
sent to the server. The extension doesn't read your name, email, phone, address or
loyalty card number.

## What is never asked for or stored

- Your password. You log in on the store's site yourself.
- Your home address or ZIP code. The store you already chose on your account is used.
- Nothing is written to disk by the server. No logs with personal data, no telemetry, no
  analytics. The only network traffic is between your browser and the store's website,
  plus the local `127.0.0.1` connection between the extension and the server.

## Extension permissions

- `alarms`: to reconnect to the server.
- Access to `www.starmarket.com` and `www.shaws.com` only.

No `tabs`, `cookies`, `storage`, `history` or all-sites permission.

## Reporting a problem

If you find personal data anywhere it shouldn't be, please open an issue without pasting
the data itself.
