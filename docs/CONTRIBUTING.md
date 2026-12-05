# Contributing

Thanks for helping. Please read [AGENTS.md](../AGENTS.md): it has the code rules and the
things this project must never do (check out, take passwords, leak personal data).

## Setup

```sh
npm install
npm run build
```

Then load `packages/server/dist/extension` in Chrome (Developer mode → Load unpacked) and
add the local server to Claude Code:

```sh
claude mcp add star-market -- node "$PWD/packages/server/dist/main.js"
```

After changing extension code, run `npm run build` and press the reload button on the
extension's card in `chrome://extensions`. After changing server code, rebuild and restart
Claude Code (or run `/mcp` to reconnect).

## Checks

```sh
npm run lint && npm run typecheck && npm run format:check && npm test && npm run build
```

CI runs the same on Node 22 and 24. Tests never call the live site; they use the scrubbed
fixtures in `tests/fixtures/`.

## Pull requests

- One change per PR, with tests written first.
- Never paste personal data (names, emails, addresses, ZIP codes, customer ids, tokens,
  HAR files) into issues, PRs, fixtures or logs.
- Update the docs in the same PR (see the list at the end of `AGENTS.md`).

## Layout

See [ARCHITECTURE.md](ARCHITECTURE.md).
