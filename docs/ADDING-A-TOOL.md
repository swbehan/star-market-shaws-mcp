# Adding a tool

A tool is something Claude can call. Most tools need a new **operation** too: the request
the extension makes to the store site.

Read `AGENTS.md` first. Tests come first at every step.

## 1. Record the site's request

Use the site in Chrome with DevTools open and find the request the page makes. Write it
down in `docs/api-notes.md`: path, query, headers, body, and the reply's shape. Save a
reply as a fixture with `npx tsx scripts/scrub.ts <in.json> tests/fixtures/starmarket/<name>.json`
and read the fixture yourself for anything personal before committing it.

If the path could ever place an order, pick a slot, or touch payment, stop: that is out of
scope, and `RequestGuard` will refuse it anyway.

## 2. Add the operation (`packages/shared/src/operations/`)

- Add the name to `OperationNameSchema` in `packages/shared/src/bridge/messages.ts`.
- Create `<Name>Operation.ts`. For a plain request, extend `DirectOperation` and
  implement:
  - `paramsSchema`: a `z.strictObject` for what the server sends.
  - `build(ctx, params)`: returns a `SiteRequest`. Use `ctx.banner.homeUrl` as the base.
    Account values from `ctx` may go into the request; they must never go into the reply.
  - `parse(body, params)`: validate the reply with zod, throw `ApiChangedError(this.name)`
    when it doesn't match, and return only what the tool needs.
    For a change to one cart line, extend `CartLineOperation` instead: it reads the cart,
    finds the line, and calls your `write(ctx, params, line)`.
    An operation that makes several paced requests, like `ClipOperation`, implements
    `Operation` directly. It calls `await runtime.pace()` before each paced request; the
    extension spaces those by one second.
- Test it against the fixture with `FakeRuntime` (`tests/shared/`). Give it a list of
  replies for operations that make more than one call.
- Register it in `packages/extension/src/content/entry.ts` (`OperationRegistry`).

## 3. Add the tool (`packages/server/src/tools/`)

- Create `<Name>Tool.ts` implementing `Tool`: `name` (snake_case), `writes` (true if it
  changes anything in the user's account; read-only mode hides and refuses those), a `description`
  written for Claude, an `input` zod object (with `.describe()` on each field), and
  `execute(input, bridge)`.
- Validate the extension's reply again with a strict schema from `shared/src/domain`.
  Throw `ApiChangedError` if it doesn't match.
- Return `{ text, data }`: `text` is what Claude reads, `data` the same facts as JSON.
- Throw `StoreMcpError` subclasses for anything the user can act on; `ToolRegistry`
  turns them into messages.
- Add it to `createToolRegistry.ts`, and update the tool-name lists in
  `tests/server/tools.test.ts` and `tests/server/McpServerAdapter.test.ts`.
- Test with `FakeBridge`, including a reply that carries a stray personal field (it must
  be rejected, not passed on).

## 4. Docs

Add the tool to the table in `README.md`. If it sends anything new to Claude, update
`docs/PRIVACY.md`.

## Adding a prompt

A prompt is a canned set of steps the user starts, like `plan_my_order`. It uses tools but
adds no operation.

- Create `packages/server/src/prompts/<Name>Prompt.ts` implementing `Prompt`: `name`
  (snake_case), `description`, `args` (zod fields with `.describe()`), and
  `render(args)`, which returns the instruction text.
- Add `new <Name>Prompt()` to the prompts list in `packages/server/src/main.ts`.
- Test `render()` for each argument, and that the steps keep any "stop and wait" rule.
- Add it to `README.md`.
