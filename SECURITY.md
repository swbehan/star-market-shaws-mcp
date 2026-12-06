# Security

How to report a security problem in star-market-shaws-mcp, and what counts as one.

## Reporting

Please report it privately: on the repository's **Security** tab, click **Report a
vulnerability**. Don't open a public issue, and don't paste personal data (names, emails,
addresses, customer ids, tokens, HAR files) into the report.

## In scope

Anything that breaks the rules in [AGENTS.md](AGENTS.md#what-this-server-must-never-do),
for example a way to:

- place an order, pick a pickup or delivery slot, or touch payment;
- take a password or other credentials;
- make the server or extension contact any host other than the store's own website, or
  let anything but the extension connect to the server;
- leak account data (customer ids, ZIP code, tokens, name, email, address) to Claude, the
  server, logs or anywhere else.

## Out of scope

- The store website itself. Report problems with it to Albertsons.
- The site changing and breaking a tool. Open a normal issue for that.
