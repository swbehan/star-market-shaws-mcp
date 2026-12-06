# Setup

How to install, run, update and remove star-market-shaws-mcp, and what to do when it
doesn't work. The short version is the quick start in the [README](../README.md).

## What you need

- Node 22 or newer (`node -v`).
- Chrome.
- Claude Code.
- A Star Market account, with your store already picked on starmarket.com. Shaw's is
  planned for a later version.

## Install

1. **Load the extension.** Run:

   ```sh
   npx star-market-shaws-mcp extension-path
   ```

   It prints the folder of the Chrome extension that ships in the package. In Chrome, open
   `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick that
   folder. The extension is called "Star Market for Claude". Pin it to the toolbar if you
   want to see its status at a glance.

2. **Add the server to Claude Code:**

   ```sh
   claude mcp add star-market -- npx -y star-market-shaws-mcp
   ```

   Claude Code starts the server when it starts, and the server stops when Claude Code
   closes. The name `star-market` is yours to choose; it shows up in tool and prompt names
   such as `/mcp__star-market__plan_my_order`.

3. **Check the connection.** Start Claude Code, then click the extension's toolbar icon.
   It shows a short checklist:
   - "Connected to Claude Code", or "Not connected to Claude Code (is it running?)".
   - "Store tab open", or "No store tab open".
   - "Can add to your cart. Can never check out."

4. **Log in** at [starmarket.com](https://www.starmarket.com/) in that Chrome, and pick
   your store there if you haven't. Leave a Star Market tab open.

5. **Ask Claude**, for example: "Check my Star Market connection, then find the cheapest
   bananas per pound."

When Claude searches, the extension opens a pinned background tab on the store's search
page and reads the results the page loads. It reuses that tab.

## How the extension connects

There is no pairing code to copy and no token to keep. The extension connects on its own
to the server on `127.0.0.1` port 47823, and retries every 30 seconds. The server accepts
only this extension, by its fixed extension ID, and nothing from the internet. Details are
in [ARCHITECTURE.md](ARCHITECTURE.md#connection-details).

## The config folder

The server keeps one small file in `~/.config/star-market-shaws-mcp/`, or in
`$XDG_CONFIG_HOME/star-market-shaws-mcp/` if you set `XDG_CONFIG_HOME`:

- `added-items.json`: which cart items Claude added, so it can tell them from yours.
  [PRIVACY.md](PRIVACY.md#what-is-never-asked-for-or-stored) says exactly what is in it.

You can delete the folder any time. Claude then treats every cart item as yours.

## Read-only mode

To let Claude search and plan without changing your cart, add the server with
`STORE_MCP_READ_ONLY` set to `1` or `true` (any case):

```sh
claude mcp add star-market -e STORE_MCP_READ_ONLY=1 -- npx -y star-market-shaws-mcp
```

If the server is already added, run `claude mcp remove star-market` first.

- Search, product details, `get_cart`, coupon lists and estimates work.
- `add_to_cart`, `update_cart_item`, `remove_from_cart` and `clip_coupons` aren't offered
  to Claude at all.
- `connection_status` says read-only mode is on, so Claude can tell you what it can do.
- `plan_my_order` still plans and estimates, then gives you a shopping list and the
  coupons to clip, so you can fill the cart on the site yourself.

Any other value leaves read-only mode off, and the server prints a warning that says so.

## Updating

`npx` keeps a copy of the package and may not fetch a new version on its own.

1. Run `npx -y star-market-shaws-mcp@latest --version` to get the newest version and see
   its number.
2. Run `npx -y star-market-shaws-mcp@latest extension-path`. If the folder is the one you
   loaded, press the reload button on the extension's card in `chrome://extensions`. If
   it's a different folder, remove the extension and **Load unpacked** the new folder.
3. Check that the version on the extension's card matches the number from step 1.
4. Restart Claude Code.

## Uninstalling

1. `claude mcp remove star-market`
2. Remove "Star Market for Claude" in `chrome://extensions`.
3. Delete the [config folder](#the-config-folder).

## Troubleshooting

Find the message you see, or the symptom.

### "Another Claude Code session is using the Star Market extension right now"

Only one Claude Code session can talk to the extension, because only one server can use
port 47823. Close the other session, or work in that one. This session takes over within
a few seconds once the other one closes. If no other session is open, another program may
be using the port: `lsof -i :47823` shows which.

### "The Star Market extension isn't connected"

- Check that Chrome is open and "Star Market for Claude" is on in `chrome://extensions`.
- Click the extension's toolbar icon. If it says "Not connected to Claude Code", wait up
  to 30 seconds, or press the reload button on the extension's card.
- Check that the server is added: `claude mcp list`.

### "You're not logged in to Star Market"

Log in at [starmarket.com](https://www.starmarket.com/) in the same Chrome, then try
again.

### "Access denied, Error 15" when you log in

The store's bot protection blocks sign-in from a browser that a script controls. Log in
by hand in your everyday Chrome, not one started by a testing tool. This project never
signs in for you.

### "No Star Market tab is open in Chrome"

Open [starmarket.com](https://www.starmarket.com/) in Chrome and log in. The extension
never opens a store tab on its own for cart or account calls.

### "Reload your Star Market tab in Chrome"

The tab was open before the extension was loaded or reloaded. Reload the tab.

### "Star Market's website changed"

The site answered in a way this version doesn't understand. [Update](#updating), and if
that doesn't help, open an issue at
<https://github.com/swbehan/star-market-shaws-mcp/issues> without pasting personal data.
