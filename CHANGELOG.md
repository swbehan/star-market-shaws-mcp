# Changelog

Every release, newest first. Written by the release workflow.

## 0.1.0 - 2026-12-06

### Features

- scripts that pick the next version and write the changelog
- turn Shaw's off behind Banner.enabled for the first release
- plan_my_order prompt
- estimate an order's cost before adding it
- list and clip coupons, coupon savings in the cart
- coupon list, product coupons and paced clipping in the store tab
- coupon model, coupon and cart-savings parsers, j4u guard rule
- cart tools, read-only mode, and added-items record
- run cart operations in the store tab
- cart read, add, update and remove operations
- cart model, parser, and cart guard rules
- MCP tools and CLI
- local WebSocket bridge to the extension
- background bridge, search tab, popup, build
- content-side runtime, account context, and search reply observer
- product and search operations with request guard
- errors, banners, domain types, bridge messages

### Fixes

- copy the extension to a folder that survives updates
- stop when the changelog has no notes for the version
- keep the source manifest version at 0.0.0
- point the not-connected error at the troubleshooting guide
- free the bridge even when closing the MCP adapter throws
- speak of the user in the third person in cart refusals and lines
- add the new changelog section below the intro text
- exit and free the bridge port when stdin closes
- sold-by-weight marker, keep unknown stores in added-items, accept READ_ONLY=true
- cart writes read the cart first and refuse duplicates and missing items plainly
- search tool describes Star Market only
- plan_my_order fits read-only mode
- read-only mode hides the write tools and says so
- read-only message covers coupon clipping
- clip skips the coupon list when nothing requested is in the cart
- clip_coupons checks coupon ids are unique numbers
- coupon search matches brand and category
- cart coupon needs isClippable, clipped needs a real clip id
- estimate says per-pound lines use the average weight, out-of-stock lines have no price
- reserve pacing slots up front, give clip a 60 s bridge wait
- plan_my_order waits for yes before adding or clipping
- estimate respects coupon minimums and caps savings
- coupon list sends only storeId and rand
- tighten coupon and cart-savings parsing
- pass on store refusals safely and check what the cart reply shows
- search tab race, missing store tab, timeouts, and port takeover
