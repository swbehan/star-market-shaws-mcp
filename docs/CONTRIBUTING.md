# Contributing

How to build from source, run the checks, write commits and pull requests, and how
releases happen.

Please read [AGENTS.md](../AGENTS.md) first: it has the code rules and the things this
project must never do (check out, take passwords, leak personal data).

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

## Commits

Every commit subject follows `type(scope)?!?: subject`, for example
`fix(server): exit when Claude Code closes`. A CI job fails the pull request if one
doesn't (merge commits are skipped). The release notes are built from these subjects.

| Type                                                                  | Release               |
| --------------------------------------------------------------------- | --------------------- |
| `feat`                                                                | minor (0.1.0 → 0.2.0) |
| `fix`, `perf`                                                         | patch (0.1.0 → 0.1.1) |
| `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert` | none                  |

A `!` after the type or scope marks a breaking change. Below 1.0 it bumps the minor
number; from 1.0 on, the major number.

## Releases

Releases are automatic, from `.github/workflows/release.yml` on every push to `main`. The
repository needs these settings first:

- A trusted publisher on npmjs.com for this repository and `release.yml` (see
  [Trusted publishing](#trusted-publishing)). No npm token is stored anywhere.
- **Settings** → **Actions** → **General** → **Allow GitHub Actions to create and approve
  pull requests**, so the workflow can open the release pull request.
- **Private vulnerability reporting** turned on in the repository's security settings, so
  the reporting steps in [SECURITY.md](../SECURITY.md) work.

How a release goes:

1. When `main` has new `feat`, `fix` or `perf` commits since the last `v*` tag, the
   workflow opens or updates one release pull request on the branch `release/next`. It
   bumps the version in `packages/server/package.json` (the project's only version) and
   adds a section to the top of `CHANGELOG.md`.
2. You may edit the release pull request by hand, for example to rewrite the notes. Once
   anyone but the workflow has pushed to it, the workflow stops overwriting it. It
   comments instead when newer commits land on `main`; update the notes, or close the pull
   request and the next push opens a fresh one.
3. Only the author merges the release pull request. Merging it runs every check, publishes
   the package to npm with provenance, then creates the `v<version>` tag and the GitHub
   Release with that version's changelog section. Publishing comes first, so a failed
   publish leaves no tag and can be re-run.

The workflow never publishes `0.0.0`. If two pushes to `main` land close together, the
tag may point at the later commit.

### Trusted publishing

The release workflow publishes through npm's trusted publishing (OpenID Connect), so no
npm token is stored. The trusted publisher on npmjs.com (package → **Settings** →
**Trusted publishing**) names the repository `swbehan/star-market-shaws-mcp` and the
workflow `release.yml`, with direct publishing allowed. The package's publishing access
requires two-factor authentication and refuses tokens that bypass it. If you rename
`release.yml`, update the trusted publisher too.

0.1.0 was published by hand, so it has no provenance; every later version has it.

## Layout

See [ARCHITECTURE.md](ARCHITECTURE.md).
