# Security

How to report a security problem in star-market-shaws-mcp, what counts as one, and the
known limits of the local connection.

## Reporting

Please report it privately: on the repository's **Security** tab, click **Report a
vulnerability**. Don't open a public issue, and don't paste personal data (names, emails,
addresses, customer ids, tokens, HAR files) into the report.

## In scope

Anything that breaks the rules in [AGENTS.md](AGENTS.md#what-this-server-must-never-do),
for example a way to:

- place an order, pick a pickup or delivery slot, or touch payment;
- take a password or other credentials;
- make the server or extension contact any host other than the store's own website;
- connect to the server from a web page, another browser extension or another computer;
- leak account data (customer ids, ZIP code, tokens, name, email, address) to Claude, the
  server, logs or anywhere else.

## Out of scope

- The store website itself. Report problems with it to Albertsons.
- The site changing and breaking a tool. Open a normal issue for that.
- A program already running on your computer posing as the server or the extension. See
  [Known limitations](#known-limitations).

## Known limitations

The extension and the server talk over a WebSocket on `127.0.0.1` port 47823. The server
accepts only connections whose `Origin` header is the extension's fixed ID.

This keeps out web pages, other browser extensions and other computers. Chrome sets the
`Origin` header itself, so a page or another extension can't fake it. The server listens
on `127.0.0.1` only, so nothing outside your computer can reach it.

It does not keep out a program already running on your computer. Such a program can pose
as either end:

- **As the extension.** A program can send the extension's `Origin` header. The server
  then drops the extension's connection and uses the program's. The extension takes the
  connection back when it reconnects, within about 30 seconds, and the program can push
  it off again. Meanwhile the program sees what Claude asks for (search terms, product
  ids, quantities, coupon ids) and can send back made-up results, such as wrong prices
  or cart contents.
- **As the server.** When no server is running, for example between Claude Code sessions,
  a program listening on port 47823 gets the extension's connection. It can then drive
  the extension: read products and your cart, add, change or remove cart items, and clip
  coupons. That includes items you added yourself, and works even in read-only mode,
  since both checks live in the server.

Either way, the program can't log in as you or see your account data: customer id, ZIP
code and tokens stay in the extension. It can't place an order, pick a pickup or delivery
slot, touch payment or reach any other website: the extension's `RequestGuard` refuses
those requests whoever asks.

A pairing token between the extension and the server is planned future work.
