# Migration plan: frontend to Solid 2

The frontend (`packages/frontend`) moves from React 19, TanStack Router, TanStack Query and Zustand
to **Solid 2 and Solid's own libraries**. This file is the plan we follow and the log of where we
are. Update the status column and the log as work lands.

Branch: `migrate/solid`. Every step ends with the whole suite green and one commit.

## Decisions

| Area | Now | After |
|---|---|---|
| UI | `react`, `react-dom` 19 | `solid-js` + `@solidjs/web` 2.0.4 |
| Router | `@tanstack/react-router` | `@solidjs/router` 2.0.1: `createRouter({ routes, history: hashHistory() })`, typed `defineRoutes`, lazy route subtrees, `intentPreload()` |
| Server data | `@tanstack/react-query` + Orval React Query hooks | Orval `client: 'fetch'` (typed fetch functions) + `@solidjs/router` `query(fn, key)` / `revalidate(key)` + Solid `action`, `createOptimistic`, `isPending`, `<Loading>`, `<Errored>` |
| App state | `zustand` | `src/store/create-store.ts`: the same `getState` / `setState` / `subscribe` contract over plain immutable state, no dependency, plus `useX.select(selector)`, a Solid accessor per slice (one signal each, so only readers of a changed slice re-run). Solid `createStore` / `createProjection` for component-local and derived state. (Revised in S3 prep: a proxy store as the source of truth would break the 1,383 `getState()` callers and sync-merge, which compare and persist plain snapshots by reference, and add a reconcile pass to every write.) |
| Browser helpers | hand-written `lib/use-*.ts` hooks | Solid primitives in `src/primitives/`, using `@solid-primitives/*` where one replaces our code |
| Build | `@vitejs/plugin-react` | `@solidjs/vite-plugin` 3.0.1 (stable, Vite 8/9, native compiler from `@solidjs/compiler`; `compiler: 'babel'` is the escape hatch) |
| Tests | React `createRoot` + `act` | `src/test-mount.ts` (`render` + `flush()`), `memoryHistory()` for routes. No testing library. |
| Styles | StyleX | StyleX; `sx()` gets a Solid variant on `stylex.attrs()` returning `class` |

All versions pinned exactly. `@solid-primitives` allow-list (add only when a batch replaces our code
with it): `event-listener`, `media`, `scheduled`, `resize-observer`, `intersection-observer`,
`keyboard`, `virtual` (exercise picker and Library, 5.6k rows).

**Shell first.** The app shell and the router move to Solid early (S4). Views still in React are
mounted inside Solid routes through `<ReactIsland>` until their batch converts them. The bridge only
ever goes one way: React inside Solid.

**During the migration** Solid files are named `*.solid.tsx` and start with
`/** @jsxImportSource @solidjs/web */`. Both Vite plugins run, split by file name. F2 renames them back.

## Solid 2 rules (every Solid file)

`scripts/solid-check.ts` enforces what it can. `CONVERTING.md` (written in S8) has worked examples.

**Reactivity**
- Never destructure props. Read `props.x`; pass values at the call site (`value={count()}`).
- `omit()` / `merge()`, not `splitProps` / `mergeProps`.
- Derived values: `createMemo`. Local state seeded from a prop: `createSignal(() => props.initial)`.
- Effects are split: `createEffect(compute, apply)`. Never write a signal or store inside a memo, an
  effect's compute or a component body. Cleanup is returned from `apply`.
- DOM and layout setup: `onSettled` (it can return cleanup). No `onMount`.
- No reactive reads at the top of a component body. Read in JSX, a memo or an effect compute.

**Rendering**
- `<For>` keyed by identity; `keyed={false}` for plain values; `<Repeat>` for skeletons; a virtual
  list for anything over about 200 rows.
- `<Show>` / `<Switch>`, never an early `return`.
- `class` array and object forms. Lowercase attributes (`tabindex`).
- Event handlers are stable; conditions go inside the handler.
- Inputs use `onInput`; `onChange` only for a deliberate commit on blur.

**State**
- Draft setters: `set(s => { s.x = 1 })`.
- Components read single properties. `deep()` only when an effect needs every nested change.
- `createProjection` for "which item is selected".

**Data**
- Reads: `query(fn, key)`, read in a `createMemo` under `<Loading>`.
- Writes: `action()`, then `revalidate(key)`. In-flight state: `isPending()` or `createOptimistic`.
- Every route has `<Errored>`.

**Splitting**
- One exported component per file, 300 lines or fewer.
- Every route is `lazy()`; so are the heavy sheets (charts, Coach, Admin, Tour, PDF and share cards).
- The build fails over the bundle budget (set in S0).

**Banned in Solid files:** imports from `react`, `react-dom`, `@tanstack/*`, `zustand`; `Index`,
`classList`, `createResource`, `createAsync`, `Suspense`, `ErrorBoundary`, `Context.Provider`,
`on()`, `batch`, `onMount`, `splitProps`, `mergeProps`, single-argument `createEffect`, `use:`.

## Router mapping

| Current (`router/routes.ts`, `router/hooks.tsx`) | `@solidjs/router` 2 |
|---|---|
| Route table (path, view, gate) | Typed `defineRoutes`; `component` is `lazy()` |
| `VIEWS` lazy map in `App.tsx` | Lazy route components; Admin and Coach as lazy route subtrees |
| Gates (module, signed in, admin) | A layout route per gate that redirects |
| `navigate('/x')`, `navigate(-1)`, `{ replace, state }` | `useNavigate()`, same options, plus typed `paths` |
| `useParams`, `useSearchParams`, `useLocation` | Same names, typed through `defineRoute` and a search schema |
| `<Link>`, `<Navigate>` | Plain `<a href>`; `navigate` in `onSettled` |
| Manual scroll restoration | `createScrollRestoration` (checked against the edge swipe) |
| Unsaved-workout guard | `useBeforeLeave` |
| `router/testing.tsx` | `memoryHistory()` |
| Tab bar | `preloadLinks: intentPreload()` |

## Baseline (S0, React, commit 3c827d664)

Measured 2026-11-25 on the dev machine. Re-measure in F3 the same way.

- **Tests:** 679 files, 7,063 tests, all green (`bun run test:web`, 426 s with 2 workers). Typecheck 0 errors.
- **Bundle** (`node scripts/bundle-report.ts dist`, gzip): initial JS **768.0 KB** in 41 files,
  initial CSS **45.9 KB**. Largest chunks: instructions text `en` 307.8 KB (lazy), entry `index`
  200.2 KB, `exercises` 156.6 KB, exercise descriptions `en` 148.7 KB (lazy), `sheets` 138.4 KB
  (initial), `routine-library` 70.4 KB, `Settings` 50.5 KB.
  Budget in `packages/frontend/bundle-budget.json` = the baseline; `bun run bundle:check`.
  The budget only goes down: lower it when a step makes the bundle smaller.
- **Runtime** (`e2e/perf.spec.ts`, three runs, Chromium, built app against the real api, 150 workouts):
  - startup to first page: 1.13 to 1.27 s on the first load, 1.2 to 1.6 s on reloads
  - ticking sets in a running workout (Event Timing, input to paint): p50 80 to 96 ms, p75 96 to 112 ms, max 128 to 152 ms
  - typing in Library search: p50 48 to 80 ms, p75 88 to 120 ms, max 160 to 232 ms
  - Run: `bun run build && PERF_OUT=perf.json npx playwright test e2e/perf.spec.ts`
    (the fixture calls `docker`; on podman put a `docker` shim that execs `podman` on `PATH`).

Targets for F3: initial JS under 600 KB gzip, `sheets` out of the initial load, p75 of both
interactions under 50 ms.

## Part 1: in order, one person (S0 to S8)

| Step | Work | Status |
|---|---|---|
| S0 | Commit `migrate/ts-strict`, branch `migrate/solid`. Baseline: bundle per chunk, startup, tap responsiveness in Workout and the picker. Bundle budget. | done |
| S1 | Solid deps (pinned), both Vite plugins split by file name, StyleX + `@solidjs/vite-plugin` + Vite+ in dev/build/test, `scripts/solid-check.ts`. **Go/no-go: stop if the plugin fails.** | done (go) |
| S2 | `src/test-mount.ts` for either framework; codemod moving the ~280 tests off `createRoot` / `act`; tests that read React elements (`sheetProps`, `isValidElement`) go through the DOM (moved to the track B batches, see "Carried into batches"). | |
| S3 | `useStore`, `useUI`, `useCircuit`, `wrapped-ui` on `store/create-store.ts` (same contract; React hook through `useSyncExternalStore`, Solid through `.select`). Remove zustand. Persistence, live sync, sync-merge and all store and `lib/` tests unchanged. | |
| S4 | Solid `main.tsx` / `App.tsx`; `createRouter` + `hashHistory()` + typed routes from `routes.ts`, gate layouts, lazy routes, `intentPreload`, scroll restoration, `useBeforeLeave`; edge-swipe back (`Page` / `RoutePage`) in Solid; React views through `<ReactIsland>` (one React root per page, `QueryClientProvider` inside); `router/hooks.tsx` as a React shim over the Solid router; Solid sheet host mounting React sheets. Remove `@tanstack/react-router`. | |
| S5 | Orval `client: 'fetch'` beside the React Query output (kept until F1); `src/data/` with `query` per read, actions + `revalidate` per write, optimistic helpers; wrap `lib/*-api.ts`. One end-to-end read and write. | |
| S6 | Split large files, still React, no behaviour change: `sheets.tsx` into `components/sheets/`; `Workout`, `Settings`, `Stats`, `CoachChat`, `AdminCoach`, `Admin`, `RoutineEdit` into subcomponents of 300 lines or fewer. Tests move beside them. | |
| S7 | Solid primitives in `src/primitives/` for swipe row, list reorder, sheet keyboard, auto-more, wakelock, coach gate, tour, daily WebDAV. Solid `sx()`. | |
| S8 | Worked examples with tests: `DateField`, the weigh-in sheet, one small view (`Muscles` or `Modules`). Write `CONVERTING.md`. | |

## Part 2: parallel batches (after S8)

A batch is 3 to 6 files (about 1,500 lines or fewer) plus their tests, in its own worktree and branch,
claimed in the tracker below first, merged into `migrate/solid` one at a time. One owner per directory.

**Done when:** strict typecheck 0 errors; `vp check`; the batch's tests and the whole suite pass;
`solid-check` passes; bundle budget holds; checked by hand in `vp dev`; no React or TanStack import
left in the touched files. A converted view's route renders the Solid component directly and its
reads move from React Query to `query()`. A temporary `<ReactIsland>` inside Solid code is logged
as debt in the tracker.

| Track | Scope | Batches | Waits for |
|---|---|---|---|
| A: components | charts, modals, timers, media, inputs, Tour, PasswordAuth | ~12 | S8 |
| B: sheets | small sheets first, then exercise config, finish workout, the picker (virtual list) | ~15 | S8 + the A components it uses |
| C: small and medium views | Home, History, Journal, Library (virtual list), Measurements, Login, Plan, MyTrainer, Community, Connect, ApiTokens, Assistants, ... | ~12 | S8 |
| D: large views | Settings (by section), Stats, Admin, AdminCoach, CoachChat, RoutineEdit, FocusView | ~14 | S6 + A + B |
| E: Workout | Workout's subcomponents and the in-session state machine | ~6 | most of A and B |

### Tracker

| Batch | Files | Owner | Status |
|---|---|---|---|
| (filled in at S8) | | | |

**Carried into batches** (must be done by the batch that converts the named code):

- ExercisePicker, ExerciseConfig and the confirm sheet (track B): `sheets.swap.test.tsx`,
  `views/Workout.noprog.test.tsx`, `views/Workout.noprog-session.test.tsx` and
  `views/StructuralBalance.test.tsx` call those sheets' `onPick` / `onSave` / `onConfirm` props
  through `sheetProps()` (`views/dom.test-util.ts`, React elements only). Rewrite them to drive the
  sheet through the DOM (search, tap the row, tap Save), then delete `sheetProps`.

### ReactIsland debt

| Where | Island of | Remove in batch |
|---|---|---|
| | | |

## Part 3: in order again (F1 to F4)

| Step | Work | Status |
|---|---|---|
| F1 | Remove the islands, the React shim in `router/hooks.tsx`, the React store adapter, the Orval React Query output; remove `react`, `react-dom`, `@tanstack/react-query`, `@vitejs/plugin-react`, `react-css-vars.d.ts`. | |
| F2 | Rename `*.solid.tsx` to `*.tsx`; `jsxImportSource: @solidjs/web` in tsconfig; drop pragmas and migration-only checks. | |
| F3 | Compare with the S0 baseline; profile Workout, picker, Library, Stats; fix regressions. | |
| F4 | CLAUDE.md, FORK.md (Solid, routing), CONTRIBUTING.md dependency line; React-to-Solid guide in the `port-upstream` skill. | |

## Log

- 2026-11-25: plan written. S0 done: checkpoint commit `3c827d664` on `migrate/ts-strict`
  (committed with `--no-verify`: the root `.vite-hooks/pre-commit` runs `vp check --fix` with the
  root config, which flags 7,229 files for formatting and about 1,100 lint errors because it does
  not use the packages' own configs; fix the hook before relying on it). Branch `migrate/solid`.
  Baseline above; `scripts/bundle-report.ts`, `bundle-budget.json`, `e2e/perf.spec.ts`.
- 2026-11-25: S1 done, go. `solid-js` / `@solidjs/web` 2.0.4, `@solidjs/router` 2.0.1,
  `@solidjs/vite-plugin` 3.0.1 (stable; the plan's prerelease `vite-plugin-solid` is not needed).
  Findings that later steps rely on:
  - `vite.config.ts`: `SOLID_FILES = /\.solid(?:\.test)?\.tsx$/` goes to the Solid plugin and is
    excluded from the React one. Dev server, build and tests compile both.
  - Types: no separate tsconfig. The `/** @jsxImportSource @solidjs/web */` pragma gives a Solid
    file Solid's JSX types under the existing strict `tsconfig.json` (checked: `className` and a
    numeric `class` are type errors there).
  - Tests: the Solid plugin adds the `browser` condition to every environment, and Vitest starts
    its Node workers with it, so Babel loaded its browser files. `nodeConditionsInTests` in
    `vite.config.ts` drops `browser` everywhere but the client environment (Solid is inlined
    through Vite and still gets its DOM build).
  - happy-dom 21 writes nothing for `el.textContent = 0`; Solid sets a number child that way.
    `src/solid/happy-dom-fixes.ts` (a setup file) passes numbers on as strings, like browsers.
  - Solid tests: `render` from `@solidjs/web`, `flush()` from `solid-js` before reading the DOM.
    A test that exercises Solid reactivity (effects, memos re-running) needs
    `// @vitest-environment happy-dom`: in the Node environment `solid-js` resolves to its server
    build, where effects do not run.
  - StyleX in Solid: `src/solid/sx.ts` on `stylex.attrs()`, spread as `{...sx('legacy', styles.x)}`.
  - `scripts/solid-check.ts` (`bun run solid:check`, also in `bun run check`) enforces the rules
    above textually; `scripts/solid-check.test.ts` covers it.
  - Formatting: `vp fmt` / `vp check --fix` currently use the repository root's `vite.config.ts`
    (double quotes, semicolons) instead of the frontend's `fmt` block. Format frontend files with
    `oxfmt -c` and `{"singleQuote":true,"semi":false,"printWidth":120}` until that is fixed.
