# Phase 4: release design

Date: 2026-12-06
Status: draft, awaiting approval
Builds on: `2026-12-05-star-market-shaws-mcp-design.md` (its "Phases" section lists
Phase 4).

## Intent

Publish a real first version, `0.1.0`, of `star-market-shaws-mcp` to npm, polished
enough that a stranger can install it in a few minutes and trust what it does. Later
versions improve it. The author places their first real order with it after this
phase.

Why: the project is for other people too, not only the author. People judge it by
the README in the first minute: they want a quick start that works and a clear
account of what it can't do. The author dislikes docs that are long and hard to
follow.

## Goals

- `0.1.0` on npm, published from GitHub Actions with provenance.
- Star Market only. Shaw's is behind a switch that is off in this version.
- Releases after that are made by a release workflow (Stewart's model, adapted for npm).
- Docs follow the Stewart and ClubSync style: a short README with a quick start and a
  table of every doc, plus an in-depth `docs/SETUP.md`.
- The seven Phase 2 follow-ups that are code fixes are done (listed below).

## Non-goals

- Shaw's support (it needs a live check of cart and coupons on shaws.com).
- Chrome Web Store listing, Claude desktop extension.
- Branch protection rules (the author can turn them on in GitHub settings; nothing in
  this phase depends on them).

## Anti-goals

- A README you have to read to the end before anything works.
- The same instructions written in two docs, which then drift apart. Each fact lives in
  one doc, and the others link to it.
- A release that publishes code CI hasn't checked.
- Advertising Shaw's, or asking for shaws.com access, in a version that doesn't support
  it.
- Anything that weakens the rules in `AGENTS.md` ("What this server must never do").

## Constraints

- A published npm version can't be reused or really taken back. Everything is checked
  before the first publish.
- npm trusted publishing can only be turned on for a package that already exists. The
  first publish uses an `NPM_TOKEN` repository secret, which the author creates and
  adds. After `0.1.0` is out, the author turns on trusted publishing and deletes the
  token. `docs/CONTRIBUTING.md` says how.
- A pull request opened by a workflow with the default `GITHUB_TOKEN` doesn't start CI
  on that pull request. The release workflow therefore runs the full check itself
  before it publishes.
- The repo is already public. `main` is the only long-lived branch, and pull requests
  are merged with merge commits.
- Laptop rules from the author's global instructions: CI runs the full suite; locally,
  run only the changed test files plus lint, typecheck and format.

## Approaches considered (release flow; author chose A)

- **A. Stewart's flow, adapted (chosen).** A small script reads the `feat:`/`fix:`
  commits since the last tag and works out the next version. The release workflow
  opens a release pull request that bumps the version and adds a `CHANGELOG.md`
  section. Merging it tags the version, creates the GitHub Release and publishes to
  npm. The pull request is needed because npm reads the version from `package.json`,
  so the bump must be committed, and it gives the author a last look before anything
  goes public. Cost: a small script to write and test.
- B. release-please (Google's GitHub Action). Same flow with no script, but it adds an
  outside tool and its config files, which is more for an auditor to read.
- C. Manual tag. The author runs `npm version` and pushes the tag. Simplest, but the
  changelog is written by hand and nothing ties the version to the commits.

## Decided design

### 1. Shaw's switch (author: "a feature flag we turn off in this version")

- `Banner` gets `readonly enabled: boolean`. `StarMarketBanner` is `true` and
  `ShawsBanner` is `false`. `supportedBanners()` returns only the enabled banners, so the
  server and extension never treat shaws.com as a store. `ShawsBanner` and its tests stay
  in the code.
- The extension manifest lists only starmarket.com in `host_permissions` and the content
  script `matches`. A test checks that the manifest's hosts are exactly the enabled
  banners' hosts, so turning Shaw's on later fails until the manifest is updated as
  well. (The manifest stays a static file; my call, to keep the build simple.)
- When no Star Market tab is found, the `connection_status` message tells the user to
  open starmarket.com and says this version supports Star Market only.
- `docs/ADDING-A-STORE.md` explains how to turn a store on: set `enabled`, add the hosts
  to the manifest, and do a live check of cart and coupons first.
- The package name keeps "shaws", so a later version can turn it on without a rename.
  The npm and GitHub descriptions say "Star Market (Shaw's planned)".

### 2. Phase 2 follow-ups (from the original spec)

1. **Server outlives its client.** When stdin closes, stop the bridge and exit, so port
   47823 is freed for the next session.
2. **`user_asked` per store.** The "Claude added this" check uses the record for the
   cart's banner, not any banner.
3. **The same product on two cart lines** (author chose: report it clearly). If a
   product is on more than one cart line, `update_cart_item` and `remove_from_cart`
   change nothing and say so: "this product is on 2 lines in your cart; change it on the
   store's site." No duplicate has been recorded yet, so the fixture is the recorded
   `cart-get.json` with one line copied, and a note in the test says it is hand-built.
4. **Error wording.** For a product that isn't in the cart, the tool checks the cart
   first and says plainly "isn't in your cart". No "Invalid input: …" and no "ask the
   user" message.
5. **Per-pound line with no weight.** `formatCart` shows "(sold by weight)" whenever
   `soldByWeight` is true.
6. **Unknown store key in `added-items.json`.** Keep the entries for known banners and
   ignore the rest, and don't drop the unknown ones on save. (With Shaw's switched off,
   a `shaws` entry counts as unknown and must survive.)
7. **Read-only switch.** `STORE_MCP_READ_ONLY` accepts `1` and `true`, case-insensitive.
   Any other non-empty value prints a warning to stderr and leaves read-only off.

The eighth follow-up, the live Shaw's cart check, moves to the release that turns
Shaw's on.

### 3. Package

- The build already bundles `shared` into `dist/main.js` and copies the built extension
  to `dist/extension`. Add `LICENSE` and the README to the published files, plus
  `description`, `keywords`, `homepage`, `bugs`, `engines` and `publishConfig.provenance`
  in `packages/server/package.json`.
- Add a `prepack` build, so `npm publish` can't ship a stale `dist`.
- A CI step runs `npm pack --dry-run` and checks the file list: `dist/main.js`, the
  extension folder with its manifest, `LICENSE` and `README.md`. No source maps holding
  paths from the build machine, no fixtures, and no tests. (Whether to drop source
  maps or keep them with relative paths is the builder's call; either way, no absolute
  paths.)
- The CLI gets `--version`.
- The version in `packages/server/package.json` is the project's only version. The
  extension's `manifest.json` version is set from it at build time, so the popup and
  `chrome://extensions` show the same number.

### 4. Release flow

- **`scripts/release/` (TypeScript, run with `tsx`)**: a port of Stewart's
  `next_release.py`. It reads the non-merge commits since the last `v*` tag. `feat` →
  minor, `fix`/`perf` → patch. While the version is below 1.0, `!` (breaking) bumps the
  minor number (my call, the usual pre-1.0 practice). Other types make no release. It
  writes the release notes, grouped as Features / Fixes / Performance, and follows the
  repo's code rules, with unit tests over sample commit lists.
- **`.github/workflows/release.yml`**, on push to `main`:
  - If `packages/server/package.json`'s version has no `v<version>` tag yet (the release
    pull request was just merged): run the full check, then `npm publish --provenance`
    from `packages/server`, then create the tag and the GitHub Release with that
    version's `CHANGELOG.md` section as notes. Publish goes first, so a failed publish
    leaves no tag and can be re-run.
  - Otherwise: work out the next version. If there is one, create or update a single
    release pull request (branch `release/next`) that bumps the version and adds the
    section to the top of `CHANGELOG.md`. If not, do nothing.
  - **Hand edits survive** (my call). Once anyone but the workflow has pushed to
    `release/next`, the workflow stops overwriting it and comments on the pull request
    that newer commits aren't in it yet. The author then updates the notes or closes the
    pull request, and the workflow opens a fresh one on the next push.
  - **Never publish `0.0.0` or a version below the latest tag** (my call). Merging the
    Phase 4 pull request is the first run of this workflow, and the version is still
    `0.0.0`, so the workflow skips publishing and opens the `0.1.0` release pull request
    instead. No `v0.0.0` tag is made, so every commit so far counts toward `0.1.0`.
  - `concurrency: release`, no cancelling. Least permissions each job needs
    (`contents: write`, `pull-requests: write`, `id-token: write` for provenance).
- **First release.** The version is `0.0.0`, and the many `feat` commits make the next
  one `0.1.0`. Its changelog entry would list every commit, so the author (or the
  builder, for the author to review) rewrites it in the release pull request as a short
  summary before merging. Editing the release pull request by hand is allowed for any
  release.
- **Commit check.** A CI job on pull requests fails if a commit subject (merge commits
  excepted) doesn't follow `type(scope)?!?: subject`, so no change misses the release
  notes. This is Stewart's `pr-rules`, reduced to commits.
- **The author merges release pull requests.** Claude never merges.

### 5. Docs (author: concise; quick start in the README; a table of every doc)

Each doc opens with one line saying what it covers. Each fact lives in one doc.

- **`README.md`**, in this order:
  1. One-line description and the guarantee: it fills your cart and never buys anything.
  2. **Quick start**: at most about six steps from nothing to "Claude found bananas":
     check Node and Chrome → `npx star-market-shaws-mcp extension-path` and Load
     unpacked → `claude mcp add …` → pair the extension → log in at starmarket.com →
     ask Claude. Each step is one line or one command, and details link to SETUP.
  3. What it can and can't do (kept short), and the tool list.
  4. **Documentation** table: doc → what it covers (Stewart style).
  5. Known limitations and future work (ClubSync style): Star Market only, Chrome only,
     Claude Code only, the site can change and break it, Load unpacked instead of the
     Web Store.
  6. Terms, risk and "not affiliated with Albertsons".
  7. AI use disclosure (ClubSync style): built with Claude Code, with the author directing
     the design and reviewing the changes. The author edits the wording.
  8. License.
- **`docs/SETUP.md`** (new): the full install, pairing and its token file, the config
  folder and what it holds, read-only mode, updating (`npx` caches; how to get the new
  version, and reloading the extension after an update), uninstalling, and
  troubleshooting by symptom (port in use, extension not connected, logged out, "Error
  15", no store tab).
- **`CHANGELOG.md`** (new; release workflow writes it), **`LICENSE`** (new, MIT,
  "Sean Behan", confirmed by the author), **`SECURITY.md`** (new: report privately through GitHub's private
  vulnerability reporting, and what counts, such as a way to place an order or leak
  account data), **`.github/pull_request_template.md`** (new: what and why, tests,
  docs updated, and confirm the "never" rules still hold).
- **`docs/CONTRIBUTING.md`**: add commits and releases: commit types, how a release
  happens, merging the release pull request, and the one-time move from the npm token
  to trusted publishing.
- **`docs/ARCHITECTURE.md`, `docs/PRIVACY.md`, `docs/ADDING-A-STORE.md`**: updated for
  the Shaw's switch and anything else that changed. Phase notes and other history leave
  the user-facing docs (the design specs keep them).
- The Phase 4 plan is written to `docs/superpowers/plans/`, like the earlier phases.

### 6. Before the first publish

On the author's laptop, from the `npm pack` tarball (not the repo): install it with
`npx`, load the extension it ships, pair it, and run a read-only session against the live
starmarket.com. Then run one cart add and remove. Merge the release pull request only
after that works. The first real order comes after the release
(`star-market-mcp-first-order` memory).

## Left to the builder

- How stdin close is detected and the shutdown order (follow-up 1).
- Source maps in the package: drop them, or keep them with relative paths.
- File layout inside `scripts/release/`, and how the workflow's "is this version
  tagged?" check is written.
- Exact README and SETUP wording, within the structure above.
