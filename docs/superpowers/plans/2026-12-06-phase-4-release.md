# Phase 4: Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `star-market-shaws-mcp` 0.1.0 to npm, Star Market only, with the Phase 2 follow-ups fixed, a release workflow that proposes and publishes versions, and short, linked docs.

**Architecture:** `Banner.enabled` hides Shaw's everywhere `supportedBanners()` is used. Cart writes read the cart first and decide from it. A `scripts/release/` module (pure functions plus two small CLIs) drives `release.yml` and a commit check in CI. `scripts/checkPackage.ts` checks the `npm pack` contents in CI.

**Tech Stack:** unchanged (Node ≥ 22, TypeScript ESM strict, npm workspaces, `@modelcontextprotocol/sdk`, `zod`, `ws`, esbuild, Vitest, ESLint, Prettier), GitHub Actions, `gh`.

**Spec:** `docs/superpowers/specs/2026-12-06-phase-4-release-design.md`. Follow-ups originate in `docs/superpowers/specs/2026-12-05-star-market-shaws-mcp-design.md` → "Phases" → 4.

## Global Constraints

- Never weaken `AGENTS.md` "What this server must never do". No new site calls except reading the cart (`cart` operation) before an update or remove.
- Only Star Market is enabled. Nothing user-facing advertises Shaw's as working; docs say "Shaw's planned".
- Never publish `0.0.0` or a version not above the latest `v*` tag. Publish happens before tagging.
- The version in `packages/server/package.json` is the only version; the server's `--version`, the MCP server info and the extension manifest all read it.
- `LICENSE`: MIT, `Copyright (c) 2026 Sean Behan`.
- Commit subjects: `type(scope)?!?: subject`, types `feat fix perf refactor docs test build ci chore style revert`. `feat` → minor, `fix`/`perf` → patch, `!` → minor below 1.0 and major from 1.0.
- Code rules from `AGENTS.md` (one class per file, ≤ 150 lines/file, ≤ 40 lines/function, constructor injection, named exports). `scripts/` follows them too.
- Docs: each opens with one line saying what it covers; each fact lives in one doc and others link to it.
- Laptop: worktree `/Users/swbehan/star-market-shaws-mcp-phase-4`, branch `phase-4-release`. Locally run only the test files you change (`npx vitest run <file>`), plus `npm run lint && npm run typecheck && npm run format:check`. CI runs the full suite.
- Claude never merges a pull request.

## Review Focus

1. A cart where the product appears on two lines → update/remove send no write and say so (Task 2 test).
2. `added-items.json` holding `{"shaws":["1"],"safeway":"junk"}` → Star Market tracking works, and after a save `shaws` is still in the file (Task 3 test).
3. Merging this phase's PR (version still `0.0.0`, no tags) → the release script proposes `0.1.0` and does not publish (Task 6 test).
4. A release PR someone edited by hand, then another commit lands on `main` → the workflow leaves the PR alone and comments (Task 7, checked by `releaseBranchIsBotOwned` test in Task 6).
5. The packed tarball containing a test, fixture, source map or `src/` file, or a manifest version that differs from the package → CI fails (Task 5 test).

---

## File structure

```
packages/shared/src/banners/   Banner.ts (+enabled), StarMarketBanner.ts, ShawsBanner.ts, supportedBanners.ts
packages/shared/src/errors/    NoStoreTabError.ts (message from banners)
packages/extension/            manifest.json (Star Market only), build.mjs (version from server package.json)
packages/extension/src/background/  ChromeTabsApi.ts (patterns injected), entry.ts
packages/server/src/
  tools/     cartWriteCheck.ts (new), UpdateCartItemTool.ts, RemoveFromCartTool.ts, cartResult.ts,
             formatCart.ts, ToolRegistry.ts (STORE_NAME from banners), createToolRegistry.ts
  config/    AddedItemsStore.ts, readOnlyFromEnv.ts (new), packageVersion.ts (new)
  cli/       ServeCommand.ts (exits on stdin close), VersionCommand.ts (new)
  main.ts
packages/server/package.json, build.mjs
scripts/checkPackage.ts, scripts/packageProblems.ts
scripts/release/  conventionalCommit.ts, nextVersion.ts, releaseNotes.ts, changelog.ts, releaseAction.ts,
                  git.ts, plan.ts (CLI), checkCommits.ts (CLI)
.github/workflows/ ci.yml (+commits, +package jobs), release.yml (new)
.github/pull_request_template.md, LICENSE, CHANGELOG.md, SECURITY.md
README.md, docs/SETUP.md (new), docs/CONTRIBUTING.md, docs/ARCHITECTURE.md, docs/PRIVACY.md, docs/ADDING-A-STORE.md
tests/shared/BannerRegistry.test.ts, tests/extension/manifest.test.ts (new), tests/server/cartWriteChecks.test.ts (new),
tests/server/AddedItemsStore.test.ts, tests/server/readOnlyFromEnv.test.ts (new), tests/server/formatCart.test.ts (new),
tests/server/ServeCommand.test.ts (new), tests/scripts/release.test.ts (new), tests/scripts/packageProblems.test.ts (new)
tests/fixtures/starmarket/cart-duplicate-lines.json (hand-built)
```

---

### Task 1: Shaw's switch

**Files:**

- Modify: `packages/shared/src/banners/Banner.ts`, `StarMarketBanner.ts`, `ShawsBanner.ts`, `supportedBanners.ts`
- Modify: `packages/shared/src/errors/NoStoreTabError.ts`, `packages/server/src/tools/ToolRegistry.ts`, `ConnectionStatusTool.ts`
- Modify: `packages/extension/manifest.json`, `packages/extension/src/background/ChromeTabsApi.ts`, `entry.ts`
- Test: `tests/shared/BannerRegistry.test.ts`, `tests/extension/manifest.test.ts` (new), `tests/shared/errors.test.ts`

**Interfaces:**

- Produces: `Banner.enabled: boolean`; `supportedBanners(): BannerRegistry` (enabled only); `allBanners(): BannerRegistry` (every banner, for tests and `AddedItemsStore`'s known ids); `storeNames(banners: BannerRegistry): string` → `"Star Market"` (joined with `/` when several); `new ChromeTabsApi(patterns: string[])`; `new NoStoreTabError(homeUrls: string[])`.

- [ ] **Step 1: Write failing tests**

```ts
// tests/shared/BannerRegistry.test.ts
it("enables only Star Market in this version", () => {
  expect(
    supportedBanners()
      .all()
      .map((b) => b.id),
  ).toEqual(["starmarket"]);
  expect(supportedBanners().forHost("www.shaws.com")).toBeNull();
  expect(allBanners().get("shaws").enabled).toBe(false);
});

// tests/extension/manifest.test.ts
it("asks for exactly the enabled stores' hosts", () => {
  const manifest = JSON.parse(readFileSync("packages/extension/manifest.json", "utf8"));
  const hosts = supportedBanners()
    .all()
    .map((b) => `https://${b.host}/*`);
  expect(manifest.host_permissions).toEqual(hosts);
  for (const script of manifest.content_scripts) expect(script.matches).toEqual(hosts);
  expect(manifest.name).toBe("Star Market for Claude");
});

// tests/shared/errors.test.ts
expect(new NoStoreTabError(["https://www.starmarket.com/"]).userMessage()).toBe(
  "No Star Market tab is open in Chrome. Open https://www.starmarket.com/, log in, then try again. This version supports Star Market only.",
);
```

Keep the existing Shaw's host/`ownsUrl` tests, using `allBanners()`.

- [ ] **Step 2: Run them, expect FAIL:** `npx vitest run tests/shared/BannerRegistry.test.ts tests/extension/manifest.test.ts tests/shared/errors.test.ts`

- [ ] **Step 3: Implement.** Add `enabled` (`true` / `false`). `allBanners()` returns both; `supportedBanners()` filters `enabled`. `NoStoreTabError` takes home URLs and builds its message from them (the `errorFromWire` path must still rebuild it: pass `supportedBanners().all().map(b => b.homeUrl)` where it is created in the extension, and carry the URLs in the wire error's existing message/details field, whichever `errorFromWire` already uses). `ChromeTabsApi` takes its URL patterns from `entry.ts`, built from `supportedBanners()`. `STORE_NAME` becomes `storeNames(supportedBanners())`. Manifest: only starmarket.com in `host_permissions` and both `matches`; `name` and `action.default_title` `"Star Market for Claude"`; description `"Lets Claude Code search Star Market and fill your cart. It can't check out."`. `ConnectionStatusTool` description says "Star Market".

- [ ] **Step 4: Run the three files plus `tests/extension/ChromeTabsApi.test.ts` and `tests/server/tools.test.ts`, expect PASS.** Fix any test that asserted the old `"Star Market/Shaw's"` text.

- [ ] **Step 5: Commit** `feat: turn Shaw's off behind Banner.enabled for the first release`

---

### Task 2: Cart writes check the cart first (follow-ups 2, 3, 4)

**Files:**

- Create: `packages/server/src/tools/cartWriteCheck.ts`
- Modify: `UpdateCartItemTool.ts`, `RemoveFromCartTool.ts`, `cartResult.ts` (drop `userItemRefusal`), `packages/server/src/config/AddedItemsStore.ts` (drop `addedAnywhere`)
- Create fixture: `tests/fixtures/starmarket/cart-duplicate-lines.json`
- Test: `tests/server/cartWriteChecks.test.ts` (new), update `tests/server/cartTools.test.ts`

**Interfaces:**

- Produces: `cartWriteCheck(cart: Cart, productId: string, userAsked: boolean, added: AddedItemsStore): string | null`. Returns the refusal text, or `null` to go ahead.

Order of checks and exact copy:

1. Not on any line → `` `${productId} isn't in your cart.` ``
2. On more than one line → `` `${productId} is on ${n} lines in your cart. Change it on the store's site; Claude only changes items on one line.` ``
3. `!userAsked && !added.has(cart.banner, productId)` → `` `You added ${productId} yourself. Ask the user first, then call again with user_asked: true.` ``

- [ ] **Step 1: Build the fixture.** Copy `cart-get.json`, duplicate one line's entry in the reply (same product id), keep everything else. Add `"_note": "hand-built from cart-get.json: no duplicate has been recorded live"` at the top level if the fixture loader ignores extra keys; otherwise put the note in the test file.

- [ ] **Step 2: Write failing tests** in `tests/server/cartWriteChecks.test.ts`, through `registry.run` with `FakeBridge`:
  - not in cart: `update_cart_item` → text `"999 isn't in your cart."`, `bridge.calls` = only `{ operation: "cart", params: {} }`.
  - duplicate: `remove_from_cart` on the duplicated id → the "on 2 lines" text, no `cart-remove` call.
  - per store: `store.add("shaws", PB)` then `update_cart_item` on `PB` in a Star Market cart → the "You added … yourself" text, no `cart-update` call.
  - happy path: `store.add("starmarket", id)` → calls are `cart` then `cart-update`.
    Update the existing `cartTools.test.ts` cases: their `FakeBridge`s also answer `cart` with `cartOf("cart-get")`, and the "won't touch" case expects the new copy and `bridge.calls` equal to the `cart` read only.

- [ ] **Step 3: Run, expect FAIL:** `npx vitest run tests/server/cartWriteChecks.test.ts tests/server/cartTools.test.ts`

- [ ] **Step 4: Implement.** Both tools: `const current = readCart(await bridge.call("cart", {}), this.added)`, then `cartWriteCheck`, then the write as today. Delete `userItemRefusal` and `AddedItemsStore.addedAnywhere`, and their tests.

- [ ] **Step 5: Run, expect PASS.** Also `tests/server/readOnlyMode.test.ts` (read-only must still refuse before any call).

- [ ] **Step 6: Commit** `fix(server): cart writes read the cart first and refuse duplicates and missing items plainly`

---

### Task 3: Small fixes (follow-ups 5, 6, 7)

**Files:**

- Modify: `packages/server/src/tools/formatCart.ts`, `packages/server/src/config/AddedItemsStore.ts`, `packages/server/src/main.ts`, `ConnectionStatusTool.ts` (note text)
- Create: `packages/server/src/config/readOnlyFromEnv.ts`
- Test: `tests/server/formatCart.test.ts` (new), `tests/server/AddedItemsStore.test.ts`, `tests/server/readOnlyFromEnv.test.ts` (new)

**Interfaces:**

- Produces: `readOnlyFromEnv(value: string | undefined, warn: (line: string) => void): boolean`.

- [ ] **Step 1: Write failing tests**

```ts
// formatCart: a line with soldByWeight: true and weightLb: null
expect(formatCart(cart)).toContain("Bananas × 3 (sold by weight) —");
// and with weightLb: 2.5 → "(~2.5 lb, sold by weight)"

// AddedItemsStore
writeFileSync(file, JSON.stringify({ starmarket: ["1"], shaws: ["2"], safeway: "junk" }));
const store = new AddedItemsStore(file, () => {});
expect(store.has("starmarket", "1")).toBe(true);
store.add("starmarket", "3");
expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({
  starmarket: ["1", "3"],
  shaws: ["2"],
  safeway: "junk",
});
// a known key with a bad value ({ starmarket: 5 }) counts as empty for that store only

// readOnlyFromEnv
for (const v of ["1", "true", "TRUE", "True"]) expect(readOnlyFromEnv(v, warn)).toBe(true);
for (const v of [undefined, "", "0", "false"]) expect(readOnlyFromEnv(v, warn)).toBe(false);
expect(readOnlyFromEnv("yes", warn)).toBe(false);
expect(warnings).toEqual([
  'STORE_MCP_READ_ONLY="yes" isn\'t understood; read-only mode is off. Use 1 or true to turn it on.',
]);
// "0" and "false" don't warn
```

- [ ] **Step 2: Run, expect FAIL:** `npx vitest run tests/server/formatCart.test.ts tests/server/AddedItemsStore.test.ts tests/server/readOnlyFromEnv.test.ts`

- [ ] **Step 3: Implement.** `AddedItemsStore` parses the file as `z.record(z.string(), z.unknown())`, validates only keys in `allBanners()` ids as `string[]`, and keeps the raw object so `save` writes unknown keys back unchanged. `main.ts` uses `readOnlyFromEnv(process.env.STORE_MCP_READ_ONLY, log)`. The read-only note in `ConnectionStatusTool` says `STORE_MCP_READ_ONLY=1 or true`.

- [ ] **Step 4: Run, expect PASS.**

- [ ] **Step 5: Commit** `fix(server): sold-by-weight marker, keep unknown stores in added-items, accept READ_ONLY=true`

---

### Task 4: Server exits when its client goes away (follow-up 1)

**Files:**

- Modify: `packages/server/src/cli/ServeCommand.ts`, `packages/server/src/mcp/McpServerAdapter.ts` (add `close()` if missing), `packages/server/src/main.ts`
- Test: `tests/server/ServeCommand.test.ts` (new)

**Interfaces:**

- Produces: `new ServeCommand(bridge, adapter, log, stdio: { transport: () => Transport; closed: Promise<void> })`. `main.ts` passes `() => new StdioServerTransport()` and a promise that resolves on `process.stdin` `end` or `close`.

- [ ] **Step 1: Write the failing test.** With a fake bridge (records `start`/`stop`), a fake adapter (records `connect`/`close`) and a `closed` promise you resolve: `run()` resolves `0` only after `closed` resolves, and afterwards `stop` and `close` were both called. Also: `run()` hasn't resolved before `closed` resolves.

- [ ] **Step 2: Run, expect FAIL:** `npx vitest run tests/server/ServeCommand.test.ts`

- [ ] **Step 3: Implement.** After `connect`, `await closed`, then `adapter.close()`, then `bridge.stop()`, log `"Claude Code closed the connection; stopping."`, return `0`. `main.ts` already exits once `run` returns, provided nothing else keeps the event loop alive. If something still does, set `process.exitCode` and call `process.exit()` in `main.ts` only.

- [ ] **Step 4: Run, expect PASS.** Then a manual check: `npm run build && node packages/server/dist/main.js < /dev/null` exits within a second, and `lsof -i :47823` shows nothing afterwards.

- [ ] **Step 5: Commit** `fix(server): exit and free the bridge port when stdin closes`

---

### Task 5: Package, version and license

**Files:**

- Create: `LICENSE`, `packages/server/src/config/packageVersion.ts`, `packages/server/src/cli/VersionCommand.ts`, `scripts/packageProblems.ts`, `scripts/checkPackage.ts`
- Modify: `packages/server/package.json`, `packages/server/build.mjs`, `packages/extension/build.mjs`, `packages/server/src/main.ts`, `.gitignore`, `.github/workflows/ci.yml`
- Test: `tests/scripts/packageProblems.test.ts` (new), `tests/server/CommandRouter.test.ts`

**Interfaces:**

- Produces: `packageVersion(packageJsonUrl: URL): string` (reads and zod-checks `version`); `VersionCommand` (name `"--version"`, prints the version); `packageProblems(input: { files: string[]; packageVersion: string; manifestVersion: string }): string[]`.

- [ ] **Step 1: Write failing tests**

```ts
const good = ["package.json", "README.md", "LICENSE", "dist/main.js",
  "dist/extension/manifest.json", "dist/extension/background.js", "dist/extension/content.js",
  "dist/extension/page.js", "dist/extension/popup.js", "dist/extension/popup.html"];
expect(packageProblems({ files: good, packageVersion: "0.1.0", manifestVersion: "0.1.0" })).toEqual([]);
expect(packageProblems({ files: [...good, "dist/main.js.map"], ... })).toEqual(["unexpected file dist/main.js.map"]);
expect(packageProblems({ files: good.filter((f) => f !== "LICENSE"), ... })).toEqual(["missing LICENSE"]);
expect(packageProblems({ files: good, packageVersion: "0.1.0", manifestVersion: "0.0.9" }))
  .toEqual(["extension manifest version 0.0.9 differs from package version 0.1.0"]);
// CommandRouter: "--version" prints the version from package.json
```

The allowed set is exactly the `good` list. Anything else is "unexpected", which covers `src/`, `tests/`, fixtures and maps.

- [ ] **Step 2: Run, expect FAIL:** `npx vitest run tests/scripts/packageProblems.test.ts tests/server/CommandRouter.test.ts`

- [ ] **Step 3: Implement.**
  - `LICENSE`: standard MIT text, `Copyright (c) 2026 Sean Behan`.
  - Server `build.mjs`: `sourcemap: false`. Extension `build.mjs`: write `dist/manifest.json` with `version` from `../server/package.json`.
  - `main.ts`: `VERSION = packageVersion(new URL("../package.json", import.meta.url))`, and register `VersionCommand`.
  - `packages/server/package.json`: `description` "Cart-only MCP server for Star Market (Shaw's planned). Claude fills your cart; you check out.", `keywords` (`mcp`, `claude`, `grocery`, `star-market`, `albertsons`), `homepage`, `bugs`, `engines: { node: ">=22" }`, `publishConfig: { access: "public", provenance: true }`, `scripts.prepack`: `cd ../.. && npm run build && cp README.md LICENSE packages/server/`. Gitignore `packages/server/README.md` and `packages/server/LICENSE`.
  - `scripts/checkPackage.ts`: runs `npm pack --dry-run --json -w packages/server`, reads `packages/server/dist/extension/manifest.json`, prints the problems from `packageProblems`, and exits 1 if there are any.
  - `ci.yml`: a `package` job (Node 22) that runs `npm ci && npx tsx scripts/checkPackage.ts`.
  - Update the GitHub repo description: `gh repo edit --description "Cart-only MCP server for Star Market (Shaw's planned). Claude fills your cart; you check out."`

- [ ] **Step 4: Run, expect PASS.** Then run `npx tsx scripts/checkPackage.ts` once locally and expect no problems printed.

- [ ] **Step 5: Commit** `build: publishable package with license, one version and a pack check`

---

### Task 6: Release scripts

**Files:**

- Create: `scripts/release/conventionalCommit.ts`, `nextVersion.ts`, `releaseNotes.ts`, `changelog.ts`, `releaseAction.ts`, `git.ts`, `plan.ts`, `checkCommits.ts`
- Test: `tests/scripts/release.test.ts` (new; split into two files if over ~150 lines)

**Interfaces:**

- `parseCommit(subject: string): { type: string; breaking: boolean; subject: string } | null` (null if it doesn't match the format or the type isn't allowed)
- `nextVersion(current: string, subjects: string[]): string | null`
- `releaseNotes(subjects: string[]): string` (sections `### Features`, `### Fixes`, `### Performance`, one `- subject` per commit, in commit order)
- `prependChangelog(changelog: string, version: string, date: string, notes: string): string` → inserts `## <version> - <date>\n\n<notes>` under the `# Changelog` heading
- `changelogSection(changelog: string, version: string): string | null`
- `releaseAction(input: { packageVersion: string; tags: string[]; subjectsSinceLastTag: string[] }): { kind: "publish"; version: string } | { kind: "propose"; version: string; notes: string } | { kind: "none" }`
- `releaseBranchIsBotOwned(authors: string[]): boolean`: true when every commit on `release/next` past `main` is by `github-actions[bot]`
- `plan.ts` CLI: prints `action=`, `version=` lines for `$GITHUB_OUTPUT`. With `--write` it also bumps `packages/server/package.json` and `package-lock.json` (via `npm version <v> --no-git-tag-version -w packages/server`) and prepends `CHANGELOG.md`. With `--notes <file>` it writes `changelogSection` for the publish case.
- `checkCommits.ts` CLI: reads subjects on stdin, prints each bad one, exits 1 if any.

- [ ] **Step 1: Write failing tests**

```ts
expect(nextVersion("0.0.0", ["feat: a", "fix: b"])).toBe("0.1.0");
expect(nextVersion("0.1.0", ["fix: b", "docs: c"])).toBe("0.1.1");
expect(nextVersion("0.1.1", ["feat!: drop x"])).toBe("0.2.0");
expect(nextVersion("1.2.3", ["refactor!: y"])).toBe("2.0.0");
expect(nextVersion("0.1.0", ["docs: a", "test: b", "chore: c"])).toBeNull();
expect(parseCommit("Merge pull request #4 from x")).toBeNull();
expect(parseCommit("fix(server): ok")).toEqual({ type: "fix", breaking: false, subject: "ok" });

// releaseAction
expect(
  releaseAction({ packageVersion: "0.0.0", tags: [], subjectsSinceLastTag: ["feat: a"] }),
).toMatchObject({ kind: "propose", version: "0.1.0" }); // never publish 0.0.0
expect(
  releaseAction({
    packageVersion: "0.1.0",
    tags: [],
    subjectsSinceLastTag: ["chore(release): 0.1.0"],
  }),
).toEqual({ kind: "publish", version: "0.1.0" });
expect(
  releaseAction({ packageVersion: "0.1.0", tags: ["v0.1.0"], subjectsSinceLastTag: ["docs: x"] }),
).toEqual({ kind: "none" });
expect(
  releaseAction({ packageVersion: "0.1.0", tags: ["v0.2.0"], subjectsSinceLastTag: [] }),
).toEqual({ kind: "none" }); // below latest tag: never publish

expect(
  changelogSection(
    prependChangelog("# Changelog\n", "0.1.0", "2026-12-07", "### Fixes\n\n- b\n"),
    "0.1.0",
  ),
).toBe("### Fixes\n\n- b");
expect(releaseBranchIsBotOwned(["github-actions[bot]"])).toBe(true);
expect(releaseBranchIsBotOwned(["github-actions[bot]", "Sean Behan"])).toBe(false);
```

- [ ] **Step 2: Run, expect FAIL:** `npx vitest run tests/scripts/release.test.ts`

- [ ] **Step 3: Implement** the pure functions, then `git.ts` (`git(...args): string` via `execFileSync`; `tags()`, `subjectsSince(tag | null)` excluding merges; `authorsAhead(base, branch)`), then the two CLIs. Compare versions numerically, not as strings.

- [ ] **Step 4: Run, expect PASS.** Then `npx tsx scripts/release/plan.ts` in the worktree prints `action=propose` and `version=0.1.0`, and `git log --format=%s --no-merges origin/main..HEAD | npx tsx scripts/release/checkCommits.ts` exits 0.

- [ ] **Step 5: Commit** `feat(release): scripts that pick the next version and write the changelog`

---

### Task 7: Workflows

**Files:**

- Create: `.github/workflows/release.yml`, `CHANGELOG.md` (`# Changelog\n\nEvery release, newest first. Written by the release workflow.\n`)
- Modify: `.github/workflows/ci.yml` (add a `commits` job)

**Interfaces:**

- Consumes: `plan.ts` outputs `action` (`publish` | `propose` | `none`) and `version`; `checkCommits.ts`; `releaseBranchIsBotOwned` through a `plan.ts --branch-owned` flag that prints `owned=true|false`.

- [ ] **Step 1: Write `ci.yml` `commits` job.** On `pull_request` only: checkout with `fetch-depth: 0`, `npm ci`, then `git log --format=%s --no-merges origin/${{ github.base_ref }}..HEAD | npx tsx scripts/release/checkCommits.ts`.

- [ ] **Step 2: Write `release.yml`.** It runs on `push` to `main`, with `concurrency: { group: release, cancel-in-progress: false }`. Job `plan` (`contents: read`): checkout with `fetch-depth: 0`, `npm ci`, run `plan.ts`, and expose its outputs.
  - **Job `publish`** (`if: action == 'publish'`; permissions `contents: write`, `id-token: write`):
    1. `setup-node` with `registry-url: https://registry.npmjs.org`.
    2. `npm ci`, then lint, typecheck, format:check, test, build, and `npx tsx scripts/checkPackage.ts`.
    3. `npm publish -w packages/server --provenance --access public` with `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}`.
    4. `plan.ts --notes notes.md`.
    5. `gh release create "v$VERSION" --target "$GITHUB_SHA" --title "v$VERSION" --notes-file notes.md`. This makes the tag.
  - **Job `propose`** (`if: action == 'propose'`; permissions `contents: write`, `pull-requests: write`):
    - If `origin/release/next` exists and `plan.ts --branch-owned` prints `owned=false`, comment on the open release PR once: "New commits are on main since this release PR was edited by hand. Update the notes here, or close this PR and the next push opens a fresh one." Then stop. Before commenting, look for an existing comment with the same text.
    - Otherwise, reset `release/next` to `main` and run `plan.ts --write`. Commit as `github-actions[bot]` with the subject `chore(release): $VERSION`, and force-push the branch.
    - Then `gh pr create` (base `main`, title `chore(release): $VERSION`), or `gh pr edit` if a PR is already open. Body: "Merging this publishes $VERSION to npm and creates the GitHub Release. Edit CHANGELOG.md here first if the notes need it. Checks don't run on this PR automatically; the release workflow runs them all before it publishes."

- [ ] **Step 3: Check the YAML** with `npx --yes @action-validator/cli .github/workflows/release.yml .github/workflows/ci.yml` (or `actionlint` if installed). Expect no errors.

- [ ] **Step 4: Commit** `ci: release workflow and commit-format check`

---

### Task 8: Docs

**Files:**

- Modify: `README.md`, `docs/CONTRIBUTING.md`, `docs/ARCHITECTURE.md`, `docs/PRIVACY.md`, `docs/ADDING-A-STORE.md`
- Create: `docs/SETUP.md`, `SECURITY.md`, `.github/pull_request_template.md`

- [ ] **Step 1: `README.md`**, at most about 120 lines, in the spec's order (section 5 of the design).
  - **Quick start**, one line or one command per step:
    1. Check `node -v` is 22 or newer.
    2. `npx star-market-shaws-mcp extension-path`, then Load unpacked that folder in `chrome://extensions`.
    3. `claude mcp add star-market -- npx -y star-market-shaws-mcp`
    4. Pair the extension (exact popup steps from the current README and code).
    5. Log in at starmarket.com.
    6. Ask Claude: "Check my Star Market connection, then find the cheapest bananas per pound."
  - A **Documentation** table: `docs/SETUP.md`, `docs/PRIVACY.md`, `docs/ARCHITECTURE.md`, `docs/CONTRIBUTING.md`, `docs/ADDING-A-TOOL.md`, `docs/ADDING-A-STORE.md`, `docs/api-notes.md`, `CHANGELOG.md`, `SECURITY.md`, `AGENTS.md`.
  - **Known limitations and future work**: Star Market only (Shaw's planned), Chrome only, Claude Code only, Load unpacked instead of the Web Store, and the site can change and break it.
  - **AI use disclosure** draft, for the author to edit: "Built with Claude Code (Anthropic). Sean directed the design, decided the safety rules and reviewed every change; Claude wrote most of the code and docs."
  - Terms and risk, "Not affiliated with Albertsons", and License (`MIT, see LICENSE`). The tool list stays.
- [ ] **Step 2: `docs/SETUP.md`**: install, pairing and where the token lives, the config folder contents, read-only mode (`1` or `true`), updating (`npx` caches: run `npx -y star-market-shaws-mcp@latest --version`, then reload the extension in `chrome://extensions`, and check its version matches), uninstalling (`claude mcp remove star-market`, remove the extension, delete the config folder), and troubleshooting by symptom (port in use, extension not connected, logged out, "Error 15", no store tab). Move every detail out of the README into here.
- [ ] **Step 3: `SECURITY.md`** (report privately with GitHub's "Report a vulnerability" button; in scope: any way to place an order, take a password, contact another host, or leak account data). **`.github/pull_request_template.md`** (What and why / Tests / Docs updated / "The never rules in AGENTS.md still hold" checkbox). **`docs/CONTRIBUTING.md`**: commit format and types, how releases happen, that only the author merges the release PR, and the one-time move from `NPM_TOKEN` to trusted publishing (npmjs.com → package → Settings → Trusted publishing → GitHub Actions, repo `swbehan/star-market-shaws-mcp`, workflow `release.yml`; then delete the secret and drop `NODE_AUTH_TOKEN` from `release.yml`).
- [ ] **Step 4: `ARCHITECTURE.md`, `PRIVACY.md`, `ADDING-A-STORE.md`**: describe the Shaw's switch, and add "turning a store on" to `ADDING-A-STORE.md`: set `enabled`, add the hosts to the manifest (the manifest test enforces it), and live-check the cart and coupons. `PRIVACY.md` says the extension can access starmarket.com only. Remove phase history from user-facing docs.
- [ ] **Step 5: Check** `npm run format:check`, and that every relative link resolves: `grep -o '](\([^)#]*\)' README.md docs/*.md SECURITY.md | ...` against the files on disk.
- [ ] **Step 6: Commit** `docs: quick-start README, SETUP guide, docs index, security and release notes`

---

### Task 9: Deliver

- [ ] **Step 1:** Run lint, typecheck and format locally, push `phase-4-release`, and open the PR to `main`, ending its body with the attribution line. Watch CI (`gh run watch <id> --exit-status`) and fix until green.
- [ ] **Step 2:** Run a whole-branch review before handing over.
- [ ] **Step 3: Author steps before merging** (Claude lists them; the author does them):
  1. Create an npm granular access token that can publish `star-market-shaws-mcp`, and add it as the repo secret `NPM_TOKEN`.
  2. Settings → Actions → General → turn on "Allow GitHub Actions to create and approve pull requests". Without it, `gh pr create` in `release.yml` fails.
  3. Settings → Code security → turn on private vulnerability reporting.
  4. Edit the AI use disclosure wording.
- [ ] **Step 4: After the author merges**, `release.yml` opens the `0.1.0` release PR. Rewrite its CHANGELOG entry as a short summary, push it to `release/next`, and let the author review it.
- [ ] **Step 5: Pre-publish check, with the author, before they merge the release PR:**
  1. From the release branch, `npm pack -w packages/server`, then in the scratchpad `npx -y ./star-market-shaws-mcp-0.1.0.tgz extension-path`.
  2. Load that folder in Chrome (remove the dev copy first), and point `claude mcp add` at the tarball.
  3. In a fresh Claude Code session in read-only mode (`STORE_MCP_READ_ONLY=true`): `connection_status`, a search, `get_cart`, `list_coupons`.
  4. Then, read-only off: add one item and remove it.
     Only then does the author merge. Afterwards, restore their normal setup with `claude mcp add star-market -- npx -y star-market-shaws-mcp`.
- [ ] **Step 6:** After `0.1.0` is on npm: remind the author about trusted publishing (CONTRIBUTING), remove the worktree once nothing is unpushed, and offer to walk them through the first real order.
