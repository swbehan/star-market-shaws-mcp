# Changelog

Every release, newest first. Written by the release workflow.

## 0.1.1 - 2026-12-06

### Fixes

- Reading and adding to the cart work again after you visit the coupons page.

## 0.1.0 - 2026-12-06

First release. Star Market only; Shaw's is planned.

### Features

- Search Star Market products with current, regular and unit prices, size and stock.
- List coupons and "for U" deals for products, and clip the ones that match items in your
  cart (paced, at most 10 per call, never in bulk).
- Read the cart, and add, change or remove items. Claude only changes items you added
  yourself when you ask.
- Estimate an order's cost, with member and coupon savings, before anything goes in the cart.
- `plan_my_order` prompt: from a list or meal to a proposed cart, your yes, a filled cart and
  the store's final breakdown.
- Read-only mode (`STORE_MCP_READ_ONLY=1` or `true`).
- Chrome extension that makes the store's own requests from your logged-in tab. It can't
  check out, pick a slot or touch payment.

### Known limitations

- Chrome and Claude Code only; the extension is loaded unpacked.
- No pairing between the extension and the server yet; see SECURITY.md.
