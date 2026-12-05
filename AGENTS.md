# Working in this repo

Rules for anyone changing code here, human or agent.

## Before you start

- Read `README.md`, `docs/ARCHITECTURE.md`, and the code you are about to change.
- Make the smallest change that does the job. Follow the patterns already in the repo
  before inventing new ones.
- Adding a tool or a store has a step-by-step guide: `docs/ADDING-A-TOOL.md`,
  `docs/ADDING-A-STORE.md`.

## What this server must never do

- **Never place an order.** No tool, endpoint, or command may check out, pick a
  pickup or delivery slot, or touch payment. `RequestGuard` refuses those paths even
  if someone registers them; don't weaken it.
- **Never take a password.** No tool argument, CLI flag, or env var accepts
  credentials. People log in in their own browser with the `login` command.
- **Never contact anything but the store.** Requests go only to the selected
  store's own hosts, through `StoreClient`. No telemetry, no analytics, no other
  services.
- **Never keep or show personal data it doesn't need.** No email, name, address,
  phone, loyalty or customer IDs, or tokens in logs, tool output, errors, fixtures,
  issues, or pull requests.
- **Never guess.** If the site answers with something unexpected, throw
  `ApiChangedError`. Don't return an empty or made-up result.

## Writing code

The code is built from small classes with clear boundaries, so adding a feature means
adding a file, not growing one.

- One class per file. Keep files around 100 lines (lint stops at 150) and functions
  under 40 lines.
- Each folder has an interface and its implementations: `banners/`, `endpoints/`,
  `tools/`, `cli/`, `errors/`. A new store, site call, MCP tool, command, or error is a
  new class in the matching folder plus one line where it is registered.
- Pass dependencies in through the constructor. No module-level singletons or hidden
  globals; `src/main.ts` is the only place that builds the object graph.
- Prefer polymorphism to `switch` and `if` chains: errors render their own message,
  tools describe themselves.
- Add a class only where something varies. Small helpers stay plain functions, and
  plain data stays a `type`.
- Clear names over comments. Use a short TSDoc comment on a public interface to state
  its contract or a non-obvious why. Don't narrate what the code does.
- Guard clauses and early returns instead of nested `if`s.
- Named exports only.
- Validate anything from outside (tool input, site responses, files on disk) once,
  with zod, where it enters. Trust it after that.
- Delete dead code and commented-out code.

ESLint enforces the size, nesting, complexity, one-class-per-file, and named-export
rules. CI fails if they're broken.

## Tests

- Write the failing test first, watch it fail, then write the code.
- Tests run only against recorded, scrubbed responses in `tests/fixtures/`. No test
  calls the live site.
- New fixtures go through `npx tsx scripts/scrub.ts <in> <out>`, and you check them
  by hand for anything personal before committing.
- Use the fakes in `tests/fakes/` instead of mocking internals.

## Checks

```sh
npm run lint && npm run typecheck && npm run format:check && npm test && npm run build
```

## Docs

Update the docs in the same change as the code:

- A new or changed tool: `README.md` (tool list) and `docs/ADDING-A-TOOL.md` if the
  steps changed.
- A new store: `README.md` and `docs/ADDING-A-STORE.md`.
- Anything about what is stored or sent: `docs/PRIVACY.md`.
- A new site call: `docs/api-notes.md`.
