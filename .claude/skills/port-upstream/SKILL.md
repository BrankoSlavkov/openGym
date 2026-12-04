---
name: port-upstream
description: Bring the latest upstream openGym changes into this fork by understanding and re-implementing them (not git merge). Use when the user asks to sync, fork, pull or port the latest upstream changes, or "get what upstream did since our last sync".
---

# Port upstream changes into the fork

This fork (FORK.md) is web-only and English-only. Its frontend uses Solid 2, TypeScript, Bun and
Vite+. Upstream still uses React. Read each upstream commit and implement the same behaviour in
the fork's code. `.fork/upstream-base` holds the last upstream commit we ported up to. The job is
always `base..upstream/main` (or a tag the user names).

## 1. See what changed

```bash
git status --short                          # must be clean; commit or ask first
git switch main && git pull --ff-only       # port on top of the current fork
git switch -c port/upstream-$(date +%Y-%m-%d)
node scripts/upstream-changes.ts           # fetches upstream, lists base..upstream/main per commit
```

The report classifies every changed file: `same`, `moved` (with our path), `removed`,
`dropped`, `new`, `missing`. Commits marked `[skip: removed paths only]` need nothing.

Then read the commits that matter, oldest first:

```bash
node scripts/upstream-changes.ts --no-fetch --diff <sha>   # one commit, removed paths filtered out
git show <sha> --stat                                       # message + full file list
git show <sha>:<path>                                       # a file as upstream has it after
```

Large ranges: read every commit message first and group commits by feature (upstream often lands a
feature, then several follow-up fixes). Port a feature once, in its final form
(`--diff` with no sha gives the whole range at once, which is better for a feature that was
reworked several times).

## 2. Decide per change

- **Removed parts** (`removed` / `dropped`, phone and watch apps, native code, translations,
  website, docs, Capacitor): skip. A shared-code change that only exists to serve a removed part
  (a new native bridge, a `MOBILE`-only branch, pairing, bearer sessions, the health store,
  widgets, a phone-only Settings row, a test of any of these) is skipped too; say so in the report.
- **Translations:** none. Port new strings as plain English: `t('Save')` becomes `'Save'`,
  `t('{0} sets', n)` a template literal, `tn(one, other, n)` an `n === 1` conditional (FORK.md).
  Never add locale files, `t()` or a language setting.
- **`same` / `moved` files.** Apply the intent to our version and preserve fork changes
  (see `git log -- <our path>`).
- **Frontend components.** Rewrite upstream React UI as Solid `.tsx`. Keep prop reads reactive
  (`props.value`), use `createSignal` for local state, `createMemo` for derived values, and
  `<Show>` and `<For>` for branches and lists. Translate `useEffect` to
  `createEffect(compute, apply)` for reactive side effects or `onSettled` for setup tied to
  mounting. Return any cleanup from `onSettled`. If an effect should run only when its input
  changes, pass a memo as its compute function.
- **Stores and server data.** Replace store hook calls with `.select(selector)` and call the
  accessor where the component needs the value. Use `getState()` for snapshot reads in handlers.
  Port server reads and writes to the helpers in `src/data/`. Read `dataQuery` results from an
  async memo and use `dataAction` to revalidate affected reads after a write.
- **Routing.** Port upstream `<Route>` changes to `src/router/app-routes.ts` and the registry under
  `src/shell/`. Use the screen's `params` prop, `nav()` for navigation and the app location helpers
  for reactive URL reads. See [FORK.md](../../../FORK.md#routing).
- **Frontend tests.** Preserve the assertions and mount the Solid screen with
  `mountRoot(host).render(() => <Screen />)` from `src/test-mount.ts`. Drive events with
  `interact` or `interactAsync` and use `// @vitest-environment happy-dom` for tests that exercise
  Solid reactivity. For a routed screen, follow the memory location setup in FORK.md.
- **`new` files.** Use TypeScript (`.ts` or Solid `.tsx`) and exact dependency pins.
  Imports name the real file (`./foo.ts`) and TypeScript stays erasable. The
  `node packages/frontend/scripts/ts-convert.ts` command renames a JS file and updates its importers.
  If you place a file somewhere other than its upstream path, add a `.fork/path-map` line.
- **`missing` files:** find where the code lives now (`git log --diff-filter=R --summary`,
  grep for a function name), port there, and add a `.fork/path-map` line.
- **Dependencies:** pin exact versions (`bun add <pkg>@<x.y.z>`, no `^`/`~`). A dependency upstream
  added only for a removed part is not added. Upstream bumps: take them when they are fixes or the
  feature needs them; read the changelog for majors.
- **Training logic** (progression, 1RM, session read-back, `lib/*`): port its unit tests with it.
  Upstream's new tests are the best spec of the change; convert them to our test setup.
- **Code that exists twice** (CLAUDE.md: sync-merge/sync-stamps, glyphs, nudge, queue): if upstream
  changed one side, both sides must match here too.
- **mcp/** runs TypeScript on Node. Adapt upstream changes to its existing modules.
- **packages/api/** is TypeScript on Bun, routed by Hono (FORK.md, "The api on Bun and Hono" and "The
  OpenAPI spec"), but its handlers keep upstream's shape, so a change usually ports line for line:
  - upstream's `packages/api/x.js` is `packages/api/x.ts` here (`git show <sha> -- packages/api/x.js` and apply it by hand, or
    rewrite the paths: `git apply` will not find the renamed file). A new upstream file is renamed
    with `bun packages/api/scripts/ts-convert.ts packages/api/new.js`. `bun run typecheck` stays at 0.
  - a change to upstream's dispatcher at the bottom of `server.js` goes into `server.ts`'s `cors` /
    `routePathOf` / `guard` / `fail`; a new `{param}` needs its pattern in `packages/api/http-app.ts`
    `PARAMS`.
  - `packages/api/openapi.yaml` is gone: its changes go into `packages/api/openapi/` (routes/<tag>.ts, schemas.ts),
    then `bun run openapi`. A new route needs a definition there (openapi-routes.test.ts), and
    `bun run openapi:check` has to keep passing when an answer changes shape.
  - `packages/api/package.json` changes are made with `bun add --exact` (there is no package-lock.json);
    a Node-only trick in a test (V8 flags, undici) needs its Bun equivalent.
- **A conflict with a fork feature** (FORK.md lists them, `git log upstream/main..main`): keep the
  fork's behaviour and adapt upstream's change around it; if they truly clash, ask the user.

## 3. Commit

One commit per upstream feature or fix (not per file), message in the repo's style, ending with
the upstream commits it ports and the attribution line:

```
Rest timer: a second chime at 10 seconds left

Upstream-Commit: 1a2b3c4d5e6f...
Upstream-Commit: 9f8e7d6c5b4a...
```

Run the checks before each commit (or at least before the last one):

```bash
(cd packages/frontend && bun run typecheck && bun run typecheck:tests && vp lint &&
  bun run solid:check && vp test run --maxWorkers=2 && vp build && bun run bundle:check)
(cd packages/api && bun run typecheck && bun run test && bun run openapi:check)
(cd mcp && bun run test)
```

## 4. Finish

- Write the upstream tip you ported up to into `.fork/upstream-base` (the report prints it) and
  commit it as the last commit: `Ported upstream up to <short sha>`.
- Report to the user: what was ported (grouped by feature), what was skipped and why, anything
  that needs their decision, and any new `.fork/path-map` lines.
- Don't merge to `main` or push unless asked.

## Never

- `git merge upstream/...` or `git pull upstream` (it would undo the structural changes).
- Push to `upstream` (push is disabled on purpose).
- Restore anything listed in `.fork/removed-paths`.
- Move `.fork/upstream-base` past a commit you haven't read.
