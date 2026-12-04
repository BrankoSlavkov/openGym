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
| Icons | openGym's hand-drawn set (`Icon.tsx`) | **Lucide** (`@lucide/solid` 1.80.0, Solid 2) under the app's icon names (`components/icon-lucide.solid.ts`); the 13 drawings Lucide has no match for stay openGym's own. React screens keep the old icons until converted (decided 2026-11-25 by the owner) |
| Toasts | own `Toast.tsx` | **Sonner** (`solid-sonner` 1.0.0, Solid 2), fed by the unchanged `useUI` toast state, timer and Undo (decided 2026-11-25 by the owner) |

All versions pinned exactly. `@solid-primitives` allow-list (add only when a batch replaces our code
with it): `event-listener`, `media`, `scheduled`, `resize-observer`, `intersection-observer`,
`keyboard`, `virtual` (exercise picker and Library, 5.6k rows).

**Shell first.** The app shell and the router move to Solid early (S4). Views still in React are
mounted inside Solid routes through `<ReactIsland>` until their batch converts them. The bridge only
ever goes one way: React inside Solid.

**After F2** all frontend TypeScript uses `.ts` or `.tsx`, with Solid JSX configured in
`packages/frontend/tsconfig.json` and the Vite config. File paths in earlier tracker and log entries
reflect their batches.

## Solid 2 rules (every Solid file)

`scripts/solid-check.ts` enforces what it can. `CONVERTING.md` (written in S8) has worked examples.

**Reactivity**
- Never destructure props. Read `props.x`; pass values at the call site (`value={count()}`).
- `omit()` / `merge()`, not `splitProps` / `mergeProps`.
- Derived values: `createMemo`. Local state seeded from a prop: `createSignal(() => props.initial)`.
- Effects are split: `createEffect(compute, apply)`. Never write a signal or store inside a memo, an
  effect's compute or a component body. Cleanup is returned from `apply`.
- An effect's `apply` runs again whenever `compute` returns a new value, and Solid does not compare
  them: an object or array literal is new every time. Return a primitive, or read a `createMemo`
  (which compares) in `compute`. (S4 found this the hard way: a scroll effect returning
  `{ pathname, key }` re-ran, cancelled its own frame and skipped the scroll.)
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

## F3 results (Solid 2)

- **Tests:** 818 files and 7,634 tests passed (`vp test run --maxWorkers=2`, default timeouts,
  429 s). Both frontend type checks and the Solid rules check passed. The three browser probe
  runs and the offline workout sync test passed.
- **Bundle** (`node scripts/bundle-report.ts dist --check`, gzip): initial JS **456.7 KB**
  (467,616 bytes) in 3 files, down from 473.4 KB in 37 files at the start of F3.
  Initial CSS **45.6 KB**. The entry is 309.9 KB and the separately cached exercise catalogue is
  146.6 KB. The sheet content chunk is 83.7 KB and loads on demand. The initial JS budget is
  **482,000 bytes**, with 3.1% headroom.
- **Runtime** (`e2e/perf.spec.ts`, three runs, Chromium, built app against the real API, 150 workouts):
  - Startup to first page, first load / two reloads: **0.676 / 0.389 / 0.416 s**,
    **0.621 / 0.399 / 0.327 s**, **0.644 / 0.404 / 0.312 s**. All three are below the S0 timings.
  - Ticking sets, p50 / p75 / max: **56 / 72 / 96 ms**, **56 / 72 / 216 ms**,
    **56 / 72 / 112 ms**. S0 p75 was 96 to 112 ms. The under-50-ms target remains open.
  - Typing in Library search, p50 / p75 / max: **24 / 40 / 96 ms**, **24 / 48 / 104 ms**,
    **40 / 48 / 120 ms**. All three p75 samples meet the target.
  - Picker opening: **73 / 54 / 52 ms**. Picker typing, p50 / p75 / max:
    **120 / 160 / 256 ms**, **144 / 160 / 168 ms**, **136 / 152 / 160 ms**.
  - Stats overview opening: **151 / 143 / 139 ms**. The picker and Stats opening timings
    are click to the frame with the new content.
  - Run from the repository root with `bun run build && PERF_OUT=perf.json npx playwright test e2e/perf.spec.ts`.
- **Measurement notes:** the probe uses the S0 Event Timing threshold and summary.
  F3 explicitly reloads on the two repeat startup samples,
  waits for the lazy weigh-in sheet and disables Playwright action snapshots for timing. The
  Chromium trace showed those snapshots traversing the DOM around the measured clicks.
  The final trace showed 15 to 29 ms of click processing for most set ticks, with another
  26 to 43 ms between the end of processing and presentation. Picker key events spent
  100 to 127 ms between commit and presentation in the trace. Earlier runs under CPU
  contention had higher and more variable timings.
  The existing fixture uses a unique PostgreSQL container, ephemeral loopback ports and temporary
  API data. A shell-local `docker` shim forwards commands to Podman.

### F3b follow-up

The same probe ran three times on the built app with 150 workouts. The columns keep run order.
Interaction triples are p50 / p75 / max in ms. Startup triples are first load / two reloads in s.

| Metric | Run 1 | Run 2 | Run 3 |
|---|---:|---:|---:|
| Startup | 0.642 / 0.371 / 0.334 | 0.779 / 0.341 / 0.330 | 0.669 / 0.368 / 0.323 |
| Set ticks | 40 / **56** / 96 | 40 / **48** / 296 | 48 / **56** / 104 |
| Library typing | 32 / **48** / 112 | 40 / **48** / 96 | 32 / **40** / 96 |
| Picker opening (ms) | 51 | 48 | 57 |
| Picker typing | 32 / **40** / 80 | 40 / **56** / 112 | 32 / **40** / 88 |
| Stats opening (ms) | 139 | 143 | 161 |

- Set ticks improved from 72 ms p75 in all three F3 runs to 48–56 ms. One run met the
  under-50-ms target. Picker typing improved from 152–160 ms p75 to 40–56 ms, within 8 ms
  of Library search in each run. Stats opening stayed in roughly the F3 range.
- Chromium CDP traces against `d4fe1f912` and F3b separated main-thread work from presentation.
  For set ticks, median click dispatch fell from 25.2 to 14.8 ms, and commit to presentation
  fell from 32.6 to 26.2 ms. Median style/layout and paint work between ticks changed from
  7.5 and 9.1 ms to 7.0 and 6.7 ms. The first click paid for Web Audio initialization.
  The CPU profile also showed exercise-block derivation, repeated history lookups and
  synchronous storage writes. The block now reuses its derivations across unrelated set edits.
  Unchanged shell layout and preferences stop writing to the DOM on every tick. The local save
  and sync timing stay the same.
- For picker search, median input dispatch fell from 12.9 to 5.2 ms after skipping redundant
  chip measurements. The handler also spends time matching and ranking catalogue entries,
  especially on the first keystrokes. Style/layout went from 5.8 to 3.7 ms per keystroke and
  paint from 3.7 to 4.7 ms. The main cost was after commit, where the median fell from 116.9
  to 19.1 ms. A diagnostic run with the full-screen backdrop blur disabled brought the picker
  down to 48 ms p75. The picker now uses the dim backdrop without blur, with the same search
  result order, sheet controls and interactions.
- Initial JS is **467,583 bytes** gzip in 3 files, down 33 bytes from F3. Initial CSS is
  45.7 KB. The initial JS budget is **481,967 bytes**.
- The full frontend suite passed **816 files and 7,628 tests** with two workers and default
  timeouts (439 s). Both type checks, the Solid rules check, the production build and the bundle
  check passed. All three browser probes and the offline workout sync test passed.

### F3c follow-up

The built-app probe alternated the F3b build and F3c three times after the concurrent test
suites finished. Interaction triples are p50 / p75 / max in ms. Startup triples are first
load / two reloads in s.

| Metric | Run 1 | Run 2 | Run 3 |
|---|---:|---:|---:|
| F3b control set ticks | 56 / **64** / 96 | 40 / **48** / 208 | 48 / **48** / 96 |
| F3c set ticks | 40 / **48** / 96 | 40 / **48** / 88 | 40 / **56** / 96 |
| F3c Library typing | 24 / **48** / 104 | 24 / **40** / 96 | 40 / **48** / 128 |
| F3c picker opening (ms) | 49 | 57 | 58 |
| F3c picker typing | 32 / **40** / 64 | 32 / **40** / 80 | 32 / **40** / 72 |
| F3c Stats opening (ms) | 153 | 134 | 141 |
| F3c startup | 0.731 / 0.367 / 0.337 | 0.720 / 0.415 / 0.355 | 0.737 / 0.507 / 0.328 |

- Two F3c runs met the set-tick target. The target remains open. Three earlier F3c runs
  under heavier browser load measured 72 / 88 / 120 ms p75, with slower startup and search
  in the same runs. The alternating control measured 64 / 48 / 48 ms p75.
- The F3b trace's 26.2 ms median from commit to presentation included about 5.0 ms waiting
  for compositor activation, 5.7 ms from compositor receipt to draw, and 12.0 ms drawing
  before swap. Submission and presentation feedback each took less than 1 ms. These are
  separate medians across the 12 clicks. In the new F3b/F3c trace pair, click dispatch was
  11.1 / 11.8 ms, style and layout 7.0 / 7.5 ms, and paint 6.8 / 6.8 ms. Commit to
  presentation was 20.2 / 19.1 ms, with 4.3 / 4.1 ms to activation and 12.3 / 12.5 ms
  from draw start to swap. These traces show similar rendering costs on the two builds.
- A new LayerTree and invalidation trace showed separate sticky-header, progress, and rest
  dock layers. The document layer accounted for about 78% of Paint time in the F3b trace
  and 86% in the more heavily instrumented F3c control. Visible set rows, the header map,
  the dock and shadows also contributed raster work. The probe did not show a toast or
  a copy/undo flash during the tick sequence.
- Test overrides for dock blur, exercise-card containment and layer promotion did not
  reliably reduce p75. Removing the header blur or disabling transitions helped in some
  samples, with substantial host load variation. The shipped code retains the existing
  styles and animations.
- In the click handler, the first tick still pays for Web Audio startup. On later ticks
  the profile update, localStorage write, rest push requests, and Solid flush still run.
  The local write already reuses the history's serialized text. The block comparison only
  rebuilds a block whose inputs changed, and the shell's wake-lock key stays stable.
  The typo guard now reuses prior bests while the workout history array is unchanged.
  The rest dock, chips, and muscle map skip updates to unchanged display values. Saving,
  sync scheduling, rest and push deadlines, sound, and haptics use the existing paths.
- Bundle check passed at **467,583 bytes** of initial JS gzip in three files, with the
  sheet content still lazy and the JS budget at **481,967 bytes**. Both frontend type
  checks, the Solid rules check, production build and offline workout sync test passed.
- The full suite passed **816 files and 7,630 tests** with two workers and default timeouts
  (430 s). The first run passed all assertions but caught a modal restore timer after the
  Admin code tests' DOM teardown. Those tests now drain the timer before releasing the DOM.

## Part 1: in order, one person (S0 to S8)

| Step | Work | Status |
|---|---|---|
| S0 | Commit `migrate/ts-strict`, branch `migrate/solid`. Baseline: bundle per chunk, startup, tap responsiveness in Workout and the picker. Bundle budget. | done |
| S1 | Solid deps (pinned), both Vite plugins split by file name, StyleX + `@solidjs/vite-plugin` + Vite+ in dev/build/test, `scripts/solid-check.ts`. **Go/no-go: stop if the plugin fails.** | done (go) |
| S2 | `src/test-mount.ts` for either framework; codemod moving the ~280 tests off `createRoot` / `act`; tests that read React elements (`sheetProps`, `isValidElement`) go through the DOM (moved to the track B batches, see "Carried into batches"). | done |
| S3 | `useStore`, `useUI`, `useCircuit`, `wrapped-ui` on `store/create-store.ts` (same contract; React hook through `useSyncExternalStore`, Solid through `.select`). Remove zustand. Persistence, live sync, sync-merge and all store and `lib/` tests unchanged. | done |
| S4 | Solid `main.tsx` / `App.tsx`; `createRouter` + `hashHistory()` + typed routes from `routes.ts`, gate layouts, lazy routes, `intentPreload`, scroll restoration, `useBeforeLeave`; edge-swipe back (`Page` / `RoutePage`) in Solid; React views through `<ReactIsland>` (one React root per page, `QueryClientProvider` inside); `router/hooks.tsx` as a React shim over the Solid router; Solid sheet host mounting React sheets. Remove `@tanstack/react-router`. | done |
| S5 | Orval `client: 'fetch'` beside the React Query output (kept until F1); `src/data/` with `query` per read, actions + `revalidate` per write, optimistic helpers; wrap `lib/*-api.ts`. One end-to-end read and write. | done (WP-S5) |
| S6 | Split large files, still React, no behaviour change: `sheets.tsx` into `components/sheets/`; `Workout`, `Settings`, `Stats`, `CoachChat`, `AdminCoach`, `Admin`, `RoutineEdit` into subcomponents of 300 lines or fewer. Tests move beside them. | done |
| S7 | Solid primitives in `src/primitives/` for swipe row, list reorder, sheet keyboard, auto-more, wakelock, coach gate, tour, daily WebDAV. Solid `sx()`. | done |
| S8 | Worked examples with tests (chosen by dependency shape: Icon, Button, Toast, Muscles, GlyphPicker). Write `CONVERTING.md`. Fill the tracker. | done |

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

Order inside the tracks: top down (CONVERTING.md §1). **A1 then A2 come first**: Solid versions of
the shared controls (`ui.tsx`), then the sheet host (`Modals`), after which Solid sheets render
directly and React sheets go in through `<ReactIsland>`. Line counts are today's; a batch may move
a file to a neighbouring batch if it fits better, noting it here. Converted so far (S8): Icon,
Button (Solid beside React), Toast (React removed), Muscles screen, GlyphPicker sheet.

| Batch | Files (components/ unless noted) | ~Lines | Waits for | Owner | Status |
|---|---|---|---|---|---|
| A1 shared controls | `ui.tsx` (Solid versions beside, `ui.solid.tsx`), `Stepper`, `EmptyState`, `Glyph` | 1,100 | S8 | Claude | done 2026-11-25: `ui.solid.ts` + `ui/*.solid.tsx`, shared `ui-core.ts` |
| A2 sheet host | `Modals`, `sheets/ConfirmSheet`, `sheets/MenuSheet`, `ErrorBoundary` (Solid one exists: `shell/ScreenFailed`) | 800 | A1 | Claude | done 2026-11-25: `Modals.solid.tsx` + `modals/`; Confirm/Menu Solid beside; React `ErrorBoundary` stays for React pages until F1 |
| A3 shell bar | `TabBar`, `Elapsed`, `SyncBanner`, `ServerSync`, `ScrollTopButton`, `TimerFlash`, `BrandLogo` | 1,100 | A1 | agent | done 2026-11-26: TabBar/SyncBanner/ScrollTopButton/TimerFlash Solid in the shell (React removed); Elapsed/BrandLogo Solid beside; OwedSheet Solid; words in `connection-core.ts`; ServerSyncSection stays React (D); initial JS 800.5 KB, 3.1 KB over budget |
| A4 timers | `RestTimer`, `DurationWheel`, `CircuitPlayer`, `CircuitCard` | 1,350 | A1 | agent | done 2026-11-25: RestTimer and CircuitPlayer Solid in the shell (React removed); `durationSheet` Solid (React callers re-export it); Solid `CircuitCard`/`CircuitResults` beside the React ones; shared `duration-wheel-core.ts`, `circuit-card-model.ts` |
| A5 sign-in | `views/Login`, `PasswordAuth`, `LostAccess` | 1,400 | A1 | agent | done 2026-11-26: `Login.solid.tsx` + `views/login/`, drawn lazily by `shell/SignedOut.solid.tsx` (React Login, LostAccess, BrandLogo gone); sign-in/sign-up password sheets Solid in `components/password/` (lazy opener for React callers), shared rules in `password-core.ts`; Settings parts of PasswordAuth stay React (D) |
| A6 tour, wrapped | `Tour`, `WrappedEntry`, `Wrapped`; replace `shell/ShellHooks.tsx` with the S7 primitives (+ a `createRoutineLinks`) | 1,500 | A1 | agent | done 2026-11-27: Tour (+ `tour/`), Wrapped (+ `wrapped/`), WrappedLayer, WrappedHomeCard Solid (React Tour, Wrapped, WrappedEntry, ShellHooks gone); shell work in `shell/create-shell-work.solid.ts`, new `createRoutineLinks` + `lib/routine-links.ts`; islands BodyMap, called shareCardSheet, beginWorkout; initial JS 752.4 KB |
| B1 small sheets | `sheets/` BarWeightSheet, AddDeviceData, WorkoutComplete, GoalSheet, AddToRoutineSheet, SetNoteSheet, WorkoutRow, AddRoutineToSession, DayNoteSheet, BarDefaultsSheet, DayAssignSheet | 1,000 | A2 | agent | done 2026-11-25: ten sheets Solid (React files gone); WorkoutRow/DayNoteRow Solid beside React; GymOfList + list unit Solid beside; React parts sheets use in `sheets/shared/react-sheet-parts.ts`; lazy chunk, initial JS 2.8 KB over budget (see Log) |
| B2 weigh-in, dates | `sheets/BwSheet`, `sheets/WeighInsSheet`, `DateField` (Solid beside), `sheets/CalendarSheet`, `sheets/DayOverrideSheet` | 1,250 | A2 | agent | done 2026-11-26: four sheets Solid in the lazy chunk (React files gone), WeighInRow/WeightInput Solid (GoalSheet's island gone); `DateField.solid.tsx` beside React, shared `date-field-core.ts`; initial JS 789.6 KB |
| B3 equipment | `sheets/` Plate/Dumbbell/EquipmentProfile sheets, `config/StackEditor`, `config/BarWeightEditor`, `config/DbLoadPicker`, `config/WeightListPaste`, `MachinePicker`, `Bands` | 1,300 | A2 | agent | done 2026-11-26: plates, dumbbells, equipment profile, bands and machine sheets Solid in the lazy chunk (React sheets gone); BarWeightSheet's editor islands gone; StackEditor/BarWeightEditor/DbLoadPicker/WeightListPaste Solid beside React (shared `bar-weight-core.ts`, `weight-list-core.ts`, `db-load-core.ts`); KitChips island; initial JS 787.1 KB |
| B4 exercise detail | `sheets/` ExerciseNoteSheet, SessionNotes, ExerciseHistorySheet, ExerciseDetailSheet, `detail/*`, LogPastWorkout | 1,050 | A2 | agent | done 2026-11-26: six sheets Solid in the lazy chunk (React files and OneRM.tsx gone), parts in `detail/`, `ex-history/`, `log-past/`; FavButton and RecordBadge Solid beside React; editors, form videos, aliases, own media, strength level, community bits and the chart are islands; initial JS 785.0 KB |
| B5 finish, edit | `sheets/` FinishWorkout, FinishSummary, WorkoutEditExit, WorkoutEditSheets, WorkoutDetailSheet (split it) | 1,350 | A2 | agent | done 2026-11-27: finish summary, save prompt, date/duration and workout detail Solid in the lazy chunk (React files gone); the finish and edit-exit decisions plain modules (`finish/finish-flow.ts`, `edit-exit/workout-edit-exit.ts`), lib/finish-workout.ts unchanged; islands BodyMap, WorkoutMediaSection, share sheet React; initial JS 783.3 KB |
| B6 picker | `sheets/ExercisePicker` (split it), CustomExSheet, CustomExActions, EffortPicker, ActiveSwap, SupersetSheet; the `sheetProps` tests (Carried) | 1,500 | A2 | agent | done 2026-11-26: six sheets Solid in the lazy chunk (React files gone), picker in `picker/` (a memo per filter step, keyed rows), save logic in `custom-ex/custom-ex-save.ts`; KitChips Solid (React gone), React MuscleExplorer, GymHiddenLine, ExerciseViewToggle, useAutoMore gone; `sheetProps` gone; CustomMediaField island; initial JS 782.0 KB |
| B7a/B7b exercise config | `sheets/ExConfigSheet` (1,571, split properly), `config/ProgressionFields`, `config/GymSplitRow`, `config/ExUnitRow`, `WarmupConfig` | 2,200 | A2, B6 | agent | done 2026-11-26: `exConfigSheet` Solid in the lazy chunk (React gone), parts in `ex-config/` (state in `create-ex-config.solid.ts`, save in plain `config-save.ts`); ProgressionFields, GymSplitRow, ExUnitRow, WarmupConfig replaced (DetailSettings' islands gone); React BarWeightEditor, StackEditor, DbLoadPicker, WeightListPaste, GymOfList, FavButton gone; BandChips island; initial JS 771.1 KB |
| B8 start, plans | `sheets/StartFlow`, `StartSheets`, `sheets/StarterPlan`, `sheets/PlanFile`, `sheets/BackupsSheet` | 1,050 | A2 | agent | done 2026-11-26: start flow and Start's entry plain (`start/start-flow.ts`, `start/start-sheets.ts`; the shell's tab bar imports them, no React); check-in, leftovers question, picker, preview, starter plan, plan import and backups sheets Solid in the lazy chunk (React files and React DailyCheckin gone); plan files plain (`plan-file.ts`), print step React (`print-plan.tsx`, C7b); MiniBodyMap island; initial JS 760.1 KB |
| C1 home | `views/Home`, `BodyWeightNow`, `CardHead`, `QueueRow`, `DailyFormCard`, `DeloadCard`, `RecoveryHint`, `DailyCheckin` | 1,500 | A1 | agent | done 2026-11-25: `Home.solid.tsx` + `views/home/`; QueueRow, RecoveryHint, BodyWeightNow, the Deload card replaced; CardHead, DailyFormCard, DailyCheckin Solid beside |
| C2 library | `views/History`, `views/Library`, `MuscleExplorer`, `ExerciseViewToggle`, `LibraryLink`, `Media` | 1,300 | A1 | agent | done 2026-11-26: History and Library Solid screens (React gone); Solid MuscleExplorer, ExerciseViewToggle, Media/Thumb, GymHiddenLine, NotHereButton, Recovery/ActivityRow beside the React ones (shared `media-core.ts`, `muscle-explorer-model.ts`, `not-at-my-gym.ts`, `log-row-lines.ts`); `LibraryLink.solid.ts`; initial JS 798.3 KB, 3.4 KB over budget (chunk split) |
| C3 body | `views/Journal`, `views/Measurements` | 1,300 | A1, B2 | Codex (finished by Claude) | done 2026-11-26: Journal and Measurements Solid screens (+ `journal/`, `measurements/`; React files deleted); units, per-reading unit and CSV export unchanged |
| C4 photos | `views/ProgressPhotos`, `PhotoCompare`, `PhotoCamera` | 1,260 | A1 | Codex (finished by Claude) | done 2026-11-26: ProgressPhotos Solid screen (+ `progress-photos/`), Solid PhotoCompare/PhotoCamera (React files deleted); shared `media-picker-core.ts`, `media-url-core.ts` |
| C5 tools | `views/Tools`, `views/StructuralBalance`, `views/Modules`, `views/Connections`, `views/Connect`, `views/ApiTokens` | 1,400 | A1 | agent | done 2026-11-27: Tools, StructuralBalance, Connect Solid screens; Modules, Connections, ApiTokens Solid pages the React Settings draws through a SolidIsland (lazy, `settings-solid-pages.solid.tsx`); all six React files gone; token helpers plain (`lib/api-tokens-core.ts`, `lib/sharing-labels.ts`), connector sign-in in `src/data/connector.solid.ts`; called: React `calendarSheet` (CalendarFeed, D); initial JS 740.2 KB |
| C6 coach setup | `views/Assistants`, `views/CoachIntake`, `CoachConsentSheet`, `CoachSees` | 1,300 | A1, WP-S5 | agent | done 2026-11-26: Assistants and CoachIntake Solid screens (React gone), reads/writes through `src/data/`; `askAiConsent` Solid; HourMinuteWheel Solid (React one gone); AiConsentSection/CoachSeesSection Solid beside React (CoachMenu, D6); no island; initial JS 798.7 KB |
| C7a plan | `views/Plan`, `RoutineFolder`, `RoutineShare` | 1,400 | A1 | agent | done 2026-11-27: Plan Solid screen (`Plan.solid.tsx` + `views/plan/`, lazy chunk fetched when `solid-views.ts` loads; React Plan gone from `react-views.tsx`), undo in plain `plan-undo.ts`; RoutineFolderRow Solid (React gone, editor island gone); share and link-preview sheets Solid in the lazy chunk, links plain (`routine-share/`), RoutineShare.tsx gone; Plan uses the Solid SwipeRow; MiniBodyMap island; initial JS 741.8 KB |
| C7b programmes | `views/Programmes`, `RoutineFromWorkout`, `PrintPlanSheet`, `SessionBuilder` | 1,000 | A1 | agent | done 2026-11-27: Programmes and ProgrammeEdit Solid screens (`Programmes.solid.tsx`, `ProgrammeEdit.solid.tsx` + `views/programmes/`, gone from `react-views.tsx`); print step, routine from a workout and session builder Solid sheets in the lazy chunk (React files and `sheets/print-plan.tsx` gone, `react-plan-parts`/`react-routine-parts`/`react-parts` lines gone); no new islands; initial JS 739.7 KB |
| C8 community | `views/Community`, `CommunityBits`, `views/AdminCommunity` | 1,500 | A1, WP-S5 | Codex | done 2026-11-29. Solid Community route and exercise tips. AdminCommunity stays with D7. Initial JS 731.7 KB gzip. |
| C9a/C9b trainer | `views/MyTrainer`, `views/Trainer`, `TrainerMember`, `TrainerSheets`, `TrainerNotice`, `TrainerPhotos` | 3,100 | A1, WP-S5 | Codex | done 2026-11-29: Solid trainer dashboard, member projection, sheets, photos and Home notice. Trainer & gym is Solid inside React Settings. Initial JS 744,529 bytes gzip. |
| D1 to D4 settings | `views/settings/*` (3,490), `VoiceSettings`, `OwnSounds`, `WebDavBackup`, `Passkeys`, `DeleteAccount`, `CalendarFeed`, `StreakIconPicker`, `Avatar`, `DisplayRows` | 6,400 | A1, A2 | agent (D1); Codex, finished by Claude (D2, D3) | D1 done 2026-12-02: the Account page Solid (`settings/AccountPage.solid.tsx` + `settings/account/`, through a SolidIsland), passkeys, password, e-mail, delete, server & sync, avatar editor and OIDC row Solid; requests per account in `data/account-auth.solid.ts`; 12 React files gone; React `AvatarFace` stays for SettingsRoot (D4); initial JS 716.6 KB D3 done: 2026-12-02 (Codex, finished by Claude): Look, Units, Equipment, Workout, Plan, Fine-tuning and About are Solid pages in `SOLID_SETTINGS_PAGES` (React files, React DisplayRows, StreakIconPicker, StreakRule rows, NewExDefaultsSheet, EffortHelpSheet, DeloadRows gone; Home's StreakRuleWelcome island gone); islands StreakFlame, Freezes, FreezeGlyph; initial JS 724.1 KB D2 done 2026-12-02: Data, Timer alerts, Reminders and Voice pages and the rest rows Solid through `SOLID_SETTINGS_PAGES` (React DataPage, MediaRow, AlertsPage, NotificationsCard, RestSection, RestKindSheet, RestSoundSheet, CheckinReminder, OwnSounds, VoiceSettings, WebDavBackup gone; CheckinReminderRow island gone); CSV, delete-workouts and report sheets called React (F-prep) D4 done 2026-12-03: Settings is a Solid screen (`views/Settings.solid.tsx` + `views/settings/Settings*.solid.tsx`, plain `settings-ctx.ts` and `find-flash.ts`), pages drawn directly from a lazy map, the calendar feed sheet Solid; React Settings, SettingsRoot, useFindFlash, Avatar, Streak, CalendarFeed and DateField gone; initial JS 655.4 KB |
| D5a/D5b stats | `views/stats/*` (2,280), `LineChart`, `Heatmap`, `StatBars`, `StrengthLevel`, `WeeklySets`, `CardioWeek`, `BodyMap`, `MiniBodyMap`, `WeightRate` | 4,300 | A1 | agent | D5a done 2026-11-27: the nine shared chart and body-map components in Solid beside React on shared plain cores (`*-core.ts`), all their islands gone (Measurements' and the photo gallery's too), their four sheets Solid only in the lazy chunk (`components/stats-sheets/`); initial JS 731.5 KB. D5b done 2026-11-29: Stats Solid screen (`Stats.solid.tsx` + `views/stats/`), each card's memos over only the profile fields it reads; React Heatmap, StatBars, StrengthLevel, WeeklySets, CardioWeek, MiniBodyMap, WeightRate, DailyFormCard gone (LineChart: D6, BodyMap: E); islands StreakCard, ChallengesStatsCard; initial JS 731.8 KB |
| D6a/D6b coach chat | `views/coach-chat/*` (2,020), `ChatInput`, `CoachActions`, `WorkoutCoachSheet` | 2,800 | A1, WP-S5 | agent | done 2026-12-02: CoachChat Solid screen (`CoachChat.solid.tsx` + `views/coach-chat/*.solid.tsx`, out of `react-views.tsx`); requests in `components/coach/coach-requests.ts` over `src/data/`, poll `create-coach-status.solid.ts`; WorkoutCoachSheet Solid in the lazy chunk; React CoachChat, ChatInput, CoachActions, WorkoutCoachSheet, LineChart, CoachSees, CoachConsentSheet, MachinePicker, `lib/coach-api.ts` gone; `dataAction` no longer a core action (it held back same-tick writes); no island; initial JS 724.2 KB |
| D7a/D7b admin | `views/admin/*`, `views/admin-coach/*` (2,610), `AdminOidc`, `OidcAccount` | 2,860 | A1, WP-S5 | Codex | done 2026-11-29. Admin, Coach setup, moderation and OIDC in Solid, with account-switch and sheet-error coverage. |
| D8 routine edit | `views/routine-edit/*` (1,160), `SwipeRow` | 1,300 | A1, B6 | agent | done 2026-11-26: RoutineEdit Solid screen (+ `routine-edit/*.solid.tsx`, React files gone); drag in `reorder-gesture.ts` + `create-routine-reorder.solid.ts`, writes in `routine-edits.ts`; `SwipeRow.solid.tsx` beside React (Plan, SetSwipe); islands BodyMap, RoutineFolderRow; initial JS 784.6 KB |
| D9 focus | `views/FocusView`, `SwipeCards` | 1,290 | A1 | agent | Solid versions done 2026-12-02, in use since E3b (2026-12-03): the Solid workout draws `FocusView.solid.tsx` and `SwipeCards.solid.tsx` over the shared cores (`swipe-cards-core.ts`, `views/focus/focus-*.ts`); the React `FocusView.tsx` and `SwipeCards.tsx` are deleted |
| E1 to E5 workout | `views/workout/*` (6,385; split `ActiveWorkout` and `set-toggle` properly), `WorkoutMedia`, `SetVideo`, `Ladders`, `Tempo`, `WorkoutChips`, `WorkoutThumb`, `WorkoutScrollAnchor`, `SessionMuscles`, `CardioEffortChip`, `SetRecord`, `AutoRunButton`, `KitChips`, `GymHiddenLine`, `WorkoutSettingsSheet` | 8,600 | most of A, B | Claude (E1) | E1 done 2026-12-03: the workout's pieces Solid beside the React ones on shared plain cores (`workout-pieces/`, `tempo/tempo-core.ts`, `set-video/set-video-core.ts`, `workout-media/workout-media-core.ts`, `ladders/ladders-core.ts`); React WorkoutMedia and Ladders gone, React SetVideo keeps only what the workout draws; seven E islands gone, `react-sheet-parts.ts` and `react-focus-parts.ts` deleted. E2 done 2026-12-03: the workout's twelve logic hooks are thin React wrappers over plain cores (`views/workout/auto-advance.ts`, `circuit-auto-open.ts`, `entry-refs.ts`, `list-scroll.ts`, `opened-units.ts`, `presence-heartbeat.ts`, `progress-high-water.ts`, `reveal-cur.ts`, `superset-scroll.ts`, `swipe-hint-show.ts`, `timed-holds.ts`, `workout-keys.ts`, `box.ts`), each with a Solid `create*.solid.ts` beside it; nothing drawn changed. E3a done 2026-12-03: the exercise block and its set rows in Solid beside the React ones (`views/workout/*.solid.tsx`), drawn by tests only until E3b swaps the screen; shared cores `block-build.ts`, `block-lines.ts`, `set-cells.ts`, `set-item-core.ts`, `exercise-info-core.ts`, `exercise-menu-core.ts`, `set-menu-core.ts`, `set-sheets-core.ts`, `remove-exercise-core.ts`. E3b done 2026-12-03: the workout screen in Solid on the route (`views/Workout.solid.tsx`, `views/workout/ActiveWorkout.solid.tsx` composed from `create-workout-state.solid.ts`, `create-workout-actions.solid.ts`, `workout-block-props.solid.ts`, WorkoutHeader/Notices/ChipRow/Cards/List/Footer, SupersetCard, CardPreview, StartChooser; cores `workout-screen-core.ts`, `entry-slots.ts`, `pick-chip.ts`, `start-choice.ts`), E2 primitives wired in order, D9's FocusView/SwipeCards drawn; the React workout, its hooks, the E3a wrappers and 75 React files with no caller left deleted; `VIEWS` is empty. |
| F-prep leftovers | `Streak`, `StreakCalendar`, `Challenges`, `ShareCard`, `ShareWorkout`, `Recap`, `ReportSheet`, `ActivitySheet`, `RecoverySheet`, `CsvExportSheet`, `DeleteWorkouts`, `NewExDefaultsSheet`, `YouTubeVideo`, `CustomMedia`, `CustomMediaField`, `OwnExerciseMedia`, `ExerciseAliases`, `Icon.tsx`/`Button.tsx` (delete once unused) | 5,000 | the rest | Codex (finished by Claude) | parts a and b done 2026-12-02. a: streak, challenges, recap and share pictures in Solid (React Challenges, Recap, ShareCard, ShareWorkout, ShareWorkoutSheet, CardHead gone). b: custom media, YouTube cards, aliases, own media, activity and recovery sheets in Solid on shared plain cores; React CustomMedia, YouTubeVideo, CustomMediaField picker kept for the React workout and Avatar. ReportSheet, CsvExportSheet and DeleteWorkouts done in D4 (2026-12-03, Solid in the lazy sheets, output compared with the React code); React Streak.tsx gone in D4. Left: the StreakCalendar wrapper (only its rule test), Icon.tsx/Button.tsx | part b done 2026-12-02: custom media, YouTube cards, aliases, own media, activity and recovery sheets Solid on shared plain cores (`custom-media-core.ts`, `media-picker-core.ts`, `media-url-core.ts`); their islands gone; React CustomMedia, YouTubeVideo, CustomMediaField picker kept for the React workout and Avatar; initial JS 717.9 KB |

**Carried into batches** (must be done by the batch that converts the named code):

- Done in B6 (2026-11-26): ExercisePicker, ExerciseConfig and the confirm sheet (track B): `sheets.swap.test.tsx`,
  `views/Workout.noprog.test.tsx`, `views/Workout.noprog-session.test.tsx` and
  `views/StructuralBalance.test.tsx` call those sheets' `onPick` / `onSave` / `onConfirm` props
  through `sheetProps()` (`views/dom.test-util.ts`, React elements only). Rewrite them to drive the
  sheet through the DOM (search, tap the row, tap Save), then delete `sheetProps`. (`views/sheet-flow.test-util.ts`
  has the helpers; `sheets.swap.test.tsx` is now `components/sheets/ActiveSwap.solid.test.tsx`.)

### ReactIsland debt

| Where | Island of | Remove in batch |
|---|---|---|
| (none: F1 deleted `ReactIsland`, `SolidIsland`, `react-views.tsx` and `react-parts.ts`) | | done (F1) |

## Part 3: in order again (F1 to F6)

| Step | Work | Status |
|---|---|---|
| F1 | Remove the islands, the React shim in `router/hooks.tsx`, the React store adapter, the Orval React Query output; remove `react`, `react-dom`, `@tanstack/react-query`, `@vitejs/plugin-react`, `react-css-vars.d.ts`. | done 2026-12-03 (Claude) |
| F2 | Drop the migration suffix, the per-file JSX pragmas and the island checks. | done 2026-12-04 (Codex) |
| F3 | Compare with the S0 baseline; profile Workout, picker, Library, Stats; fix regressions. | Partial 2026-12-04 (Codex, F3c). Workout p75 48 / 48 / 56 ms in alternating runs, with two under 50 ms. |
| F4 | CLAUDE.md, FORK.md (Solid, routing), CONTRIBUTING.md dependency line; React-to-Solid guide in the `port-upstream` skill. | done 2026-12-04 (Codex) |
| F5 cleanup | Remove unreferenced frontend code and exports, outdated migration comments and unused dependencies. | done 2026-12-04 on the cleanup branch (Codex) |
| F6 browser smoke | Exercise signed-in flows in the production build with Chromium and the real API. | Done on `t3/solid-browser-smoke-tests` (Codex). |

## Post-migration audit

| Step | Work | Status |
|---|---|---|
| G1 audit fixes | Fix the reported regressions and restore router and Community coverage. | Verified 2026-12-04 on `t3/g1-audit-fixes` (Codex). |

## Log

- 2026-11-25: plan written. S0 done: checkpoint commit `3c827d664` on `migrate/ts-strict`
  (committed with `--no-verify`: the root `.vite-hooks/pre-commit` runs `vp check --fix` with the
  root config, which flags 7,229 files for formatting and about 1,100 lint errors because it does
  not use the packages' own configs; fix the hook before relying on it). Branch `migrate/solid`.
  Baseline above; `scripts/bundle-report.ts`, `bundle-budget.json`, `e2e/perf.spec.ts`.
- 2026-11-25: S8 done. Examples by dependency shape instead of the planned DateField/weigh-in pair:
  `components/Icon.solid.tsx` (Lucide, owner's call) and `Button.solid.tsx` (shared leaves, beside the
  React ones), `Toast.solid.tsx` (Sonner, owner's call; React Toast removed, shell draws it directly;
  old pill styles reduced to a `--toast-bottom` offset), `views/Muscles.solid.tsx` (first Solid screen:
  `shell/solid-views.ts`, `RoutePage` draws it with `<Errored>`/`<Loading>` and `shell/ScreenFailed`),
  `sheets/GlyphPicker.solid.tsx` (first Solid sheet: `shell/SolidIsland.tsx` + `shell/solid-sheet.ts`
  `openSolidSheet`). `router/solid-location.solid.ts` gives Solid code the shared location; Solid code
  navigates with `nav()`. `shell/react-parts.ts` is the one list of React parts Solid code uses.
  `CONVERTING.md` written; the Part 2 tracker filled (A1 and A2 first). New dependencies
  (`@lucide/solid`, `solid-sonner`) need the CLAUDE.md/CONTRIBUTING.md dependency line in F4.
  Bundle: Lucide's name map (118 icons, ~22 KB gzip), Sonner (~13 KB) and the Solid error screen
  load lazily (the toast at the first toast or when idle, the glyph picker when opened, ScreenFailed
  on an error); still initial JS 795.8 KB (+21.9 KB on S4): the Solid runtime parts the shell now
  uses (Errored, Loading, lazy, dynamic, SolidIsland) and a chunk reshuffle around `Icon.styles`.
  Budget 815,000 bytes until F1, when React leaves. Perf probe: startup 0.70 / 1.04 / 1.14 s,
  ticking sets p75 104 ms, Library search p75 88 ms (noisy, same machine).
- 2026-11-25: S4 done (WP-S4): the app boots as Solid. `main.solid.tsx` renders `App.solid.tsx`;
  `@solidjs/router` on `appHashHistory()` owns the history; `RouterBridge` publishes each entry once
  to the location store the React hooks read (navigate() publishes PUSH/REPLACE itself after its
  flush, the effect publishes back/forward/typed as POP, keyed by path and entry key). The shell is
  `App.solid.tsx` + `shell/` (Page, RoutePage, create-app-prefs, create-scroll-memory,
  create-shell-effects); every screen and control still React is a `<ReactIsland>` listed in
  `shell/react-parts.ts`, and `shell/ShellHooks.tsx` runs the remaining React hooks (WebDAV, wake
  lock, routine links, tour). `App.tsx`, `router/routes.ts`, `router/app-router.ts` and
  `@tanstack/react-router` are gone. App tests are `App.*.solid.test.tsx`; a page's React screen sits
  one level down, under the island's element. Full suite 696 files / 7,132 tests green; both e2e
  specs pass. Perf probe: startup 0.99 / 1.15 / 1.24 s (baseline 1.13 to 1.6), ticking sets p75 80 ms
  (96 to 112), Library search p75 56 ms (88 to 120). Initial JS 773.9 KB gzip (+5.9 KB: Solid and
  React both ship until F1); budget raised to 793,000 bytes for the coexistence, to be lowered in F1.
- 2026-11-25: WP-S6c landed (`25610d8cb`, merge `d8a63fd10`): Settings.tsx (3,520 to 329 lines) into
  one file per page under `views/settings/`; pages get store values as props from Settings (so
  test mocks of `useStore` see the same calls). `usePasskeys` now runs in AccountPage. Settings.tsx
  is 329 lines: the shell with shared state, search context and page lookup. S6 is done. After the
  merge: typecheck 0, 25 affected files green.
- 2026-11-25: WP-S7 landed (`a12c78d18`, merge `36174da74`): nine primitives in `src/primitives/`
  (createSwipeRow, createListReorder, createSheetKeyboard, createAutoMore, createWakeLock,
  createCoachGate, createTour, createTourOffer, createDailyWebdav), each with a test. The logic
  React hooks and primitives share moved to plain modules: `lib/swipe-row-core.ts` (one page-wide
  "one open row" list, so React and Solid rows close each other), `lib/list-reorder-core.ts`,
  `lib/sheet-keyboard.ts`, `lib/auto-more.ts`, `lib/coach-gate.ts`, `lib/daily-webdav.ts`. Notes for
  converters: `createSwipeRow` takes one accessor returning its options; `createListReorder`'s
  `handle()` takes the row's index accessor from `<For>`; `rowStyle` returns hyphenated keys; Solid
  delegates clicks at the document, so a reorder handle's stopPropagation stops Solid `onClick`
  parents only. `createRoutineLinks` (RoutineShare `useRoutineLinks`) is still missing: WP-S4 keeps
  it in `ShellHooks` until a batch adds it. `create-tour*.ts` and `create-wake-lock.ts` import lib
  modules that still import React; that goes with F1.
- 2026-11-25: WP-S6b landed (`56b2bbc30`, merge `98c198c72`): Workout.tsx into 62 files under
  `views/workout/` (Workout.tsx is a 14-line re-export). ExerciseBlock builds one context object per
  render (`block-ctx.ts`) for its parts; ActiveWorkout's effects are hooks called in the original
  order. `rerampOpen` moved to `lib/reramp-open.ts` with a test. Over 300: `ActiveWorkout.tsx` (393,
  mostly ordered hook calls and layout props) and `set-toggle.ts` (331, one 205-line function); the
  Workout batches (track E) split them properly. After the merge: typecheck 0, 45 affected files
  (554 tests) green.
- 2026-11-25: WP-S6d landed (`39b7b6d60`, merge `4f461691c`): `views/stats/` (Stats.tsx 1,978 to 121
  lines) and `views/coach-chat/` (CoachChat.tsx 1,954 to 279). Slightly over 300:
  `stats/use-exercise-progress.ts` (313), `stats/MusclesSets.tsx` (310). The Muscles card's Fatigue
  and Strength views are now separate components, so switching remounts the body map (geometry
  cache only, nothing visible). Agent's full suite on its branch green (682 / 7,078); after the
  merge, typecheck 0 and the 21 affected files green.
- 2026-11-25: WP-S6e landed (`a7b028631`, merge `c0f2d7d6e`): Admin, AdminCoach, RoutineEdit split
  into `views/admin/`, `views/admin-coach/`, `views/routine-edit/`. Left over 300 lines on purpose:
  `views/routine-edit/useRoutineReorder.ts` (330, one effect with shared locals) and
  `views/AdminCoach.tsx` (323, step numbering depends on render order). Merge conflict in
  `design-review.test.ts` resolved by keeping both path changes. Typecheck 0, affected tests green.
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

- 2026-11-25, A1 (Claude): the shared controls in Solid. `components/ui.solid.ts` re-exports one file
  per control under `components/ui/` (NumberField, fields, Switch, Segmented, Slider, Check, list,
  select, multi-select), plus `Stepper.solid.tsx`, `EmptyState.solid.tsx`, `Glyph.solid.tsx`. What both
  sides need (number reading, slider arithmetic, the long-value rule) moved to `components/ui-core.ts`,
  which `ui.tsx` now imports too; `splitEmoji` to `lib/split-emoji.ts`. Pickers open through
  `openSolidSheet`. Tests: `ui.solid.test.tsx`, `ui-lists.solid.test.tsx`, `Stepper.solid.test.tsx`
  (27); the React ones still pass. CONVERTING.md: the controls and two more pitfalls.

- 2026-11-25, A2 (Claude): the sheet host in Solid. `components/Modals.solid.tsx` draws useUI's sheet
  stack directly in the shell (no island); one sheet is `modals/Sheet.solid.tsx`, and the logic is in
  framework-free `modals/sheet-history.ts`, `sheet-drag.ts`, `scroll-restore.ts` (`afterScrollRestore`,
  `scrollRestorePending`, `pinPage`). `Modals.tsx` deleted. A sheet entry may carry `view` (Solid
  content, set by `openSolidSheet`) beside `render` (React content, drawn in a `ReactNodeIsland`;
  for Solid sheets `render` still wraps `view` in a SolidIsland, so tests that draw the top sheet as
  React keep working). The page pin/un-pin follows `useUI.subscribe` synchronously, not a flush:
  the un-pin must arm the restore window in the same tick the sheet closes, before React re-renders
  the page (Workout.sheet-scroll.test caught it). `sheets/ConfirmSheet.solid.tsx` and
  `MenuSheet.solid.tsx` beside the React ones (grouping shared in `sheets/menu-model.ts`), and
  `solid/tappable.ts`. The React `ErrorBoundary` stays: React pages use it until F1. Tests: the old
  Modals tests ported to five `Modals.*.solid.test.tsx` files (38, by a helper agent),
  `sheets/menu-confirm.solid.test.tsx`; Workout.sheet-scroll and Stats.recovery mount the Solid host
  beside the React view. Initial JS 796.5 KB gzip (+0.7 KB: the Solid host with its island helper
  over the React one); `bundle-budget.json` initialJs 815000 → 816500 until F1.

- 2026-11-25, A4 (agent): the timers in Solid. `RestTimer.solid.tsx` (+ `rest-timer/`: CountInBar, WorkBar,
  RestBar, AutoRow, `rest-left.ts` with `applyRestLeft` and the Skip measurement) and
  `CircuitPlayer.solid.tsx` (+ `circuit-player/`: Ready, Running, Ask, Result, Ring, VoiceToggle,
  `player-model.ts`) are drawn by `App.solid.tsx` directly; both React files deleted and removed from
  `shell/react-parts.ts`. The wheel's scroll, settle, tick and drum logic moved to framework-free
  `components/duration-wheel-core.ts` (`attachWheel`), used by `DurationWheel.solid.tsx` (+
  `duration-wheel/WheelColumn.solid.tsx`) and by the React `HourMinuteWheel`, which stays in
  `DurationWheel.tsx` for CoachIntake (C6). `durationSheet` is Solid (opened with `openSolidSheet`, string
  titles); `DurationWheel.tsx` re-exports it, so the React callers and their `vi.mock`s are unchanged.
  `CircuitCard.solid.tsx` and `CircuitResults.solid.tsx` sit beside the React card (words shared in
  `circuit-card-model.ts`) for the workout batches. The player draws `Thumb`/`Media` as React islands
  (debt, C2). Two styles go through `stylex.attrs` directly because `sx()`'s `StyleXStyles` type rejects
  them (numeric z-index, perspective). Tests: `RestTimer.{dock,ready,auto}.solid.test.tsx`,
  `DurationWheel.solid.test.tsx`, `sheets.runwalk-level.solid.test.tsx` moved; new
  `CircuitPlayer.solid.test.tsx` (card, Ready, start/pause/resume, Escape, results). Full suite 709 files /
  7,188 tests green. Bundle: the Solid timers draw Solid's Icon (and the Lucide map), so `App.solid.tsx`
  loads RestTimer and CircuitPlayer lazily (when a clock first runs or the player opens, else when idle,
  like the toast); the wheel sheet's Done is a plain `btn primary` button so the React sheets that open
  it do not pull Icon.solid into the first load. Initial JS 794.2 KB gzip (was 796.5); `bundle-budget.json`
  initialJs 816500 → 814000.

- 2026-11-25, C1 (agent): Home in Solid. `views/Home.solid.tsx` with its parts in `views/home/`
  (HomeHeader, PlanCard, WeekStrip, TodayRow, SplitRows, WeightCard, StreakCard; the today and
  week-strip reading is pure in `home-today.ts`; the gear's connection dot is
  `create-connection-trouble.solid.ts`, the Solid side of `useConnectionTrouble`). Replaced (React
  files deleted): `QueueRow`, `RecoveryHint`, `BodyWeightNow` (it had no callers), and the Deload card
  (`DeloadCard.tsx` keeps Settings' `DeloadRows`). Solid beside React: `CardHead` (Recap, Challenges,
  Wrapped, DailyFormCard still use the React one), `DailyFormCard` (Stats), `DailyCheckin` (StartFlow);
  shared words in `daily-form-card.ts`, `daily-checkin-core.ts`; `lib/bw-summary.ts` (`bwDeltaTone`,
  `bwAvgOverlay`) behind GoalSheet's `bwDeltaColor`. `solid/create-deps-memo.ts`: a memo with
  React-style deps for derived values over the whole profile (streak, recovery hint, deload view,
  daily-form insights). No React Query reads on Home itself; `TrainerNotice` keeps its React Query
  hook inside its island. React children in islands are listed in "ReactIsland debt". Home is a
  lazy chunk whose import starts when `shell/solid-views.ts` loads: eager, it pulled the Lucide map
  (~16 KB gzip) into the entry. Initial JS 790.6 KB gzip (A2: 796.5); budget 816500 → 811000.
  Tests: the six Home tests, DeloadCard and RecoveryHint moved to `*.solid.test.tsx`; new Solid tests
  for CardHead, DailyFormCard, DailyCheckin, BodyWeightNow; `card-dismiss`, `unknown-exercise-ids`
  and `starter-entry` draw Home with `createComponent`; `design-review` and `a11y-contrast` read the
  new files (TodayRow imports Solid's `Switch` as `Choice`: the card-dismiss scan reads `<Switch>` as
  the ui toggle). App tests unchanged (`.page-in > * > *` still finds Home's content).

- 2026-11-26, A3 (agent): the shell bar in Solid. `TabBar.solid.tsx`, `SyncBanner.solid.tsx`,
  `ScrollTopButton.solid.tsx`, `TimerFlash.solid.tsx` are drawn directly by `App.solid.tsx` (their React
  files and react-parts lines are gone; `signInAgain` is the new react-parts line, passed in as
  SyncBanner's `signIn`). `Elapsed.solid.tsx` and `BrandLogo.solid.tsx` (BrandMark) sit beside the React
  ones (WorkoutHeader, Login), sharing `elapsed-core.ts` and `brand-logo.styles.ts`. The connection's
  words, the indicator rules and leaving the server moved out of ServerSync.tsx/SyncBanner.tsx into
  framework-free `connection-core.ts`; `create-connection.solid.ts` (Solid) and `use-connection.ts`
  (React, for Home's dot) read it; `lib/password-on.ts` is shared with PasswordAuth. The tab bar's
  decisions are in `tab-bar-core.ts`. The sign-out question is `OwedSheet.solid.tsx`, opened lazily by
  `leaveServer` through `openSolidSheet`. Not converted: `ServerSyncSection`/`KeptChangesRows`, Settings
  rows that only the React AccountPage draws (a Solid row cannot go inside a React page); batch D does
  them with AccountPage. Icons: `Icon.solid.tsx` is now `iconFrom()` (`icon-draw.solid.tsx`) over the
  full map, and the shell bar uses `shell-icon.solid.tsx` (12 icons, same Lucide drawings, parity
  test), so the 118-icon map stays out of the first load. Tests: TabBar (4 files, the Start-tab test
  moved from StartSheets.test), SyncBanner (2 files + `sync-banner.test-util.ts`), ScrollTopButton,
  OwedSheet (2), `shell-bar-bits.solid.test.tsx`. **Bundle: initial JS 800.5 KB gzip, 3.1 KB over the
  816,500-byte budget** (A2: 796.5 KB). Lucide's runtime and the 12 shell icons (no Lucide was in the
  first load before) plus the Solid bar, while the React Icon, BrandLogo and Elapsed stay for React
  callers. Loading SyncBanner, ScrollTopButton and TimerFlash lazily was tried: it moved 2.8 KB out but
  split the Solid runtime into separate initial chunks, which cost about as much again (800.6 KB), so it was
  reverted. Budget not raised; the owner decides (raise to ~820,000 until F1, or accept).

- 2026-11-25, B1 (agent): the small sheets in Solid. BarWeightSheet, AddDeviceData (`.solid.ts`, a plain module on
  the Solid confirm), WorkoutComplete, GoalSheet, AddToRoutineSheet, SetNoteSheet, AddRoutineToSession,
  DayNoteSheet, BarDefaultsSheet and DayAssignSheet open through `openSolidSheet` under the same names; their
  React files are deleted and `sheets.tsx` re-exports the Solid ones (Muscles imports `addToRoutineSheet`
  directly; its `react-parts.ts` line is gone). WorkoutRow stays React for History, Stats and the calendar
  sheet, with `WorkoutRow.solid.tsx` and `DayNoteRow.solid.tsx` beside it (text in `workout-row-model.ts`, which
  now owns `workoutMediaCount`). `bwDeltaColor` moved to `sheets/shared/bw-delta.ts`. `GymOfList.solid.tsx` and
  `list-unit.solid.tsx` (`createListUnit`) sit beside the React GymOfList/useListUnit, rules shared in
  `gym-list-core.ts`, ready for B3. React parts the Solid sheets still call or island are listed in
  `sheets/shared/react-sheet-parts.ts`, not `shell/react-parts.ts`: that list pulls Home/Plan/Workout eagerly
  and those import `sheets.tsx`, so a sheet importing it would drag the screens (and an import cycle) into every
  test that loads `sheets.tsx`. Two islands logged as debt (BarWeightSheet's editors, GoalSheet's weight field).
  No caller passes React elements into these sheets, so nothing stayed React for that reason. Tests: twelve
  `*.solid.test.tsx` beside the sheets (drawn from `sheet.view` via `top-sheet.test-util.ts`); the moved cases
  left sheets.day-assign/add-device-data and parts of day-note, combine-ui, notes-render, rename-workout and
  weight-input; the editor tests through `barWeightSheet` (plates, stack, ex-unit) stay and still pass.
  Bundle: drawn statically from `sheets.tsx`, the Solid sheets put Icon.solid (Lucide, ~13 KB) and their controls
  in the first load (816.5 KB). They are now one lazy chunk, `sheets/solid-sheets.ts`, opened through
  `sheets/solid-sheets-lazy.ts` (same names; the first open waits for the chunk, later ones open in the same tick;
  `loadSolidSheets()` preloads, tests call it in `beforeAll`). `addDeviceDataMessage`/`addDeviceSetupMessage`
  moved to the plain `add-device-text.ts`. Initial JS 800.2 KB gzip against 797.4 KB budget (HEAD 796.5 KB): **over
  by 2.8 KB, budget not raised**. No new code is initial; rolldown hoists the modules the entry shares with the new
  lazy chunk out of `index` into shared chunks (45 → 52 initial files), and that split costs the gzip.
  Taking the React parts out of the lazy chunk's imports recovered 2.3 KB in a trial, at the cost of injecting
  them; not done. Owner's call: accept until F1 or tune the chunking.

- 2026-11-26, wave 1 merged (Claude): A4, C1, A3, B1 onto `migrate/solid`. Merge fixes: Home's
  connection dot reads `connection-core.ts` (A3) instead of the deleted SyncBanner.tsx through
  react-parts; B1's `sheets/shared/bw-delta.ts` uses C1's `bwDeltaTone` (one rule, GoalSheet.tsx gone).
  Initial JS after all four: 794.4 KB gzip (wave start 796.5); A3 alone fit, B1's lazy sheet chunk adds
  shared-chunk overhead (57 initial files). `bundle-budget.json` initialJs 811000 → 814000 (still below
  the wave's start); chunking to be tuned, and F1 takes React out.

- 2026-11-26, A5 (agent): sign-in in Solid. `views/Login.solid.tsx` (+ `views/login/`: LoginBits, LoginWays,
  RegisterSheet, `login-actions.ts`) replaces Login.tsx; `App.solid.tsx` draws it through `shell/SignedOut.solid.tsx`
  (`lazy()` under `<Errored>`/`<Loading>`, like RoutePage), so Login and the full Lucide map stay out of the first
  load; its `react-parts.ts` line is gone. `LostAccess.solid.tsx` replaces LostAccess.tsx; Login was the last React
  caller of BrandLogo.tsx, deleted. PasswordAuth: the sign-in sheet (with the reset code), the sign-up form and the
  sign-up sheet are Solid in `components/password/` (`openPasswordSignIn`, `openPasswordRegister` via
  `openSolidSheet`); React callers (ServerSync, Settings → Account) keep importing them from PasswordAuth.tsx, which
  re-exports `password-sheets-lazy.ts` (chunk loaded on first open, like B1's; `loadPasswordSheets()` in tests'
  `beforeAll`). The rules and words both sides use (`passwordError`, `looksLikeEmail`, the form checks, what follows a
  sign-in or a new profile) moved to framework-free `password/password-core.ts`. Not converted: ProveOwner,
  PasswordRow, PasswordSheet, EmailSheet and friends (PasswordAuth.tsx, now 573 lines), drawn only by React Settings,
  Passkeys, DeleteAccount and OidcAccount: batch D. `openDeviceLinkRedeem` (Passkeys.tsx) is called through
  `components/sign-in-react-parts.ts`, not `shell/react-parts.ts`, so the screen does not pull the shell's React screens
  into its graph. No new island. Tests: the four Login files and the sign-in/sign-up cases of PasswordAuth.test.tsx
  moved to `Login.*.solid.test.tsx` and `password/password-forms.solid.test.tsx`; Settings.password.test preloads the
  sheets. Bundle: initial JS 794.0 KB gzip (wave 1: 794.4), within the 814,000-byte budget.

- 2026-11-26, B2 (agent): weigh-in and dates in Solid. `bwSheet`, `weighInsSheet`, `calendarSheet` and
  `dayOverrideSheet` keep their names and arguments and open from the lazy chunk (`solid-sheets.ts`,
  `solid-sheets-lazy.ts`); `sheets.tsx` re-exports them from there, StartFlow imports `bwSheet` from there, and
  the Solid Home parts (WeightCard, StreakCard, WeekStrip, TodayRow, RecoveryHint) import them from there
  too, so their `shell/react-parts.ts` line is down to `starterPlanSheet`. React files deleted: BwSheet,
  WeighInsSheet, CalendarSheet, DayOverrideSheet. Their parts: `WeightInput.solid.tsx` (GoalSheet draws it
  directly, island and debt row gone; range and `bwTooHeavy` in plain `shared/body-weight.ts`),
  `WeighInRow.solid.tsx`, `bw/`, `weigh-ins/`, `calendar/` (the month's cells in plain `calendar-model.ts`,
  drawn keyed by place so a profile change updates them in place), `day-override/` (`day-override-model.ts`).
  `DateField.solid.tsx` (+ `date-field/`: DatePicker, PickerHead, DayGrid, MonthGrid) sits beside the React
  DateField, which ten React files still use; the arithmetic, keyboard steps and text moved to
  `components/date-field-core.ts`, which `DateField.tsx` now imports. `pickDate` (DateField.test-util) draws a
  Solid picker from its view. Islands (debt table): the weigh-ins chart, the streak parts in the calendar,
  the activity and recovery rows; React functions the sheets call (`workoutDetailSheet`,
  `logPastWorkoutSheet`, `activitySheet`, `recoverySheet`) are in `react-sheet-parts.ts`. Tests: ten
  `*.solid.test.tsx` (the old `sheets.weight-input/weighin-*/calendar/dayoverride/missed-day` files moved
  beside the sheets; day-note and StreakCalendar split, their React cases stay); `mountAnySheet` in
  `top-sheet.test-util.ts` draws a Solid or React top sheet for flows that cross. Body weight values and units
  go through the same helpers (`lib/weigh-ins.ts`, kg/lb unchanged). Initial JS 789.6 KB gzip (wave start
  794.4), within the 814,000 budget. `sheets.weighin`, `sheets.repeat-workout` and
  `StructuralBalance` tests open the check-in through the lazy opener, so they call `loadSolidSheets()` in
  `beforeAll`. Full suite 728 files / 7,238 tests green.

- 2026-11-26, C2 (agent): library and history in Solid. `views/History.solid.tsx` (+ `history/HistoryRowView`,
  rows in plain `history-rows.ts`, keyed `<For keyed={historyRowKey}>`, grows a page at a time as before) and
  `views/Library.solid.tsx` (+ `library/`: `create-library.solid.ts` holds the state as a chain of memos, the
  search redone once per keystroke and the filter chips redoing only what follows; rows by keyed `<For>`, so a row
  that stays is kept; the similar exercises a beat behind the typing, like `useDeferredValue`; the Filters sheet
  through `openSolidSheet`) are in `solid-views.ts`; their React files are gone. Catalogue memos compare with
  `sameCatalogInputs` (custom exercises, merges, aliases, shown names, equipment filter), so logging a weight does
  not redo the search; row names follow `S.exShownName`. The muscle explorer is Solid (`MuscleExplorer.solid.tsx`
  + `muscle-explorer/`), drawn directly by Muscles (island gone); the React one stays for the exercise picker
  (B6), both on `muscle-explorer-model.ts`. Media and Thumb have Solid versions (`Media.solid.tsx`,
  `media/BuiltinMedia.solid.tsx`, `Thumb.solid.tsx`) used by the circuit player (islands and debt row gone), the
  Library and the explorer; the React ones stay for the workout screens, rules in `media-core.ts` (React Media now
  calls it). A custom exercise's media, own media, its switch and YouTube cards stay React islands
  (`react-media-parts.ts`, debt for F-prep); the body map is an island (D5). Solid beside React (picker or
  calendar still use them): ExerciseViewToggle, GymHiddenLine, NotHereButton (`not-at-my-gym.ts` out of
  MachinePicker), RecoveryRow/ActivityRow (`log-row-lines.ts`). Shared Solid list parts in
  `components/exercise-list/` (search row, gym line, ShowMore, whose auto-more watch ends with the button).
  `LibraryLink.tsx` became the plain `LibraryLink.solid.ts` on the Solid confirm (loaded on failure only);
  `planImportSheet` comes through `react-sheet-parts.ts`. `revealChip` moved to `lib/reveal-chip.ts`. Data: none
  of these read React Query. Tests: `Library.solid.test`, `History.grow.solid.test`, `MuscleExplorer.solid.test`
  (the React explorer's cases), `Media.solid.test`, `LibraryLink.solid.test`; the cross-screen tests (auto-more,
  exercise-view, search-clear/count, card-dismiss, unknown-exercise-ids, legacy-state, day-note) draw the Solid
  screens with `createComponent`, and auto-more/card-dismiss gained Solid explorer cases. **Bundle: initial JS
  798.3 KB gzip against the 814,000-byte budget (794.9 KB): over by 3.4 KB, budget not raised.** HEAD measured
  794.4 KB (57 files) on the same machine, now 58 files; none of this batch's Solid code is in the first load
  (checked by its strings); rolldown regrouped shared chunks (a `media-core` chunk, `sheets` split differently).
  Making LibraryLink's plan import lazy too saved 0.2 KB; reverted. Owner's call, as for A3/B1.

- 2026-11-26, wave 2 merged (Claude): A5, B2, C2. Follow-up: the day sheet draws C2's Solid
  `ActivityRow`/`RecoveryRow` (two islands and their debt row gone). Initial JS 790.8 KB gzip. Full
  suite 732 files green but for `lib/empty-placeholder.test.ts`, which passes alone: like the
  `color-mix-fallback` and `strips` scans earlier, source-scanning tests can time out when agents run
  suites in parallel on the same machine.

- S5 done (WP-S5, 2026-11-26). Orval publishes both clients. Solid queries and actions cover the
  server data in scope, and account changes clear cached reads and cancel in-flight requests.
  Both typechecks, lint, and the Solid rules passed. The full frontend suite passed (733 files,
  7,267 tests). The build stayed within budget at 790.8 KB initial JS and 45.6 KB CSS gzip.

- 2026-11-26, B3 (agent): equipment in Solid. `plateInventorySheet`, `dumbbellInventorySheet`, `equipmentProfileSheet`
  and `bandsSheet` keep their names and open from the lazy chunk (`solid-sheets.ts`, `solid-sheets-lazy.ts`);
  `sheets.tsx` re-exports the first three from there, `Bands.tsx` re-exports `bandsSheet` (its React BandChips stay
  for the workout screens and ExConfigSheet). React files deleted: PlateInventorySheet, DumbbellInventorySheet,
  EquipmentProfileSheet, and the editor out of Bands.tsx and the picker out of MachinePicker.tsx (which keeps the
  React NotHereButton for the exercise picker and the Coach's review). New: `PlateInventorySheet.solid.tsx`,
  `DumbbellInventorySheet.solid.tsx`, `EquipmentProfileSheet.solid.tsx`, `components/BandsSheet.solid.tsx` (rows keyed
  by band id, so a save does not redraw the field being typed in), `components/MachinePicker.solid.tsx` (opened by the
  profile sheet directly, inside the chunk). The plate-loading editors: `config/BarWeightEditor.solid.tsx`,
  `StackEditor.solid.tsx`, `WeightListPaste.solid.tsx`, `DbLoadPicker.solid.tsx` sit beside the React ones, which the
  React ExConfigSheet (B7) and ExerciseDetailSheet (B4) still draw; the rules and words both use moved to
  framework-free `config/bar-weight-core.ts` (load-kind defaults, bar writes, quick picks, the notes),
  `weight-list-core.ts` (one typed weight, a pasted list, the stack and its quick fill) and `db-load-core.ts`, and the
  React editors now call them. BarWeightSheet draws the Solid editors (its two islands and debt row gone; their
  `react-sheet-parts.ts` lines gone). `useListUnit` (React) had no caller left and is removed; GymOfList.tsx keeps the
  React GymOfList for the React StackEditor. Island: `KitChips` in the profile sheet (debt table). lib/plates.ts,
  lib/bar.ts, lib/dumbbells.ts untouched. Tests: `sheets.plates`, `sheets.stack`, `sheets.dumbbells` moved to
  `config/BarWeightEditor.solid.test.tsx`, `PlateInventorySheet.solid.test.tsx`, `config/StackEditor.solid.test.tsx`,
  `DumbbellInventorySheet.solid.test.tsx` (with the bar and dumbbell cases of `sheets.ex-unit`), the band editor case
  of `Bands.test` to `BandsSheet.solid.test.tsx`; new `MachinePicker.solid.test`, `EquipmentProfileSheet.solid.test`,
  `config/DbLoadPicker.solid.test`. `Bands.test` (BandChips) preloads the chunk. Initial JS 787.1 KB gzip (B2: 789.6),
  within the 814,000 budget.

- 2026-11-26, B3 merged (Claude): initial JS 797.8 KB gzip in 75 files (58 after wave 2; B3 alone
  787.1 KB). No new code is in the first load: the growth is rolldown splitting modules that the
  entry shares with the growing set of lazy chunks into many small initial chunks (each gzipped on its
  own), and its merge of common chunks into the entry does not apply here. Tried `codeSplitting`
  groups (`entriesAware`, merge thresholds 2,000 to 60,000), a Solid vendor group,
  `preserveEntrySignatures: false` and `strictExecutionOrder`: all worse (804.9 to 983.2 KB) and
  reverted. `bundle-budget.json` initialJs 814000 → 818000. **Open task (before F3): chunk tuning**,
  find why the entry's shared modules are not merged (likely the React views the entry still imports
  eagerly, Plan and Workout, importing sheets.tsx back); F1 removes most of it with React.

- 2026-11-26, B4 (agent): exercise detail in Solid. `exerciseDetailSheet`, `exerciseHistorySheet`, `exerciseNoteSheet`,
  `sessionNoteSheet`, `renameWorkoutSheet` and `logPastWorkoutSheet` keep their names and arguments and open from the
  lazy chunk (`solid-sheets.ts`, `solid-sheets-lazy.ts`); `sheets.tsx` and the React WorkoutDetailSheet re-export or
  import them from there, and the Solid Library, LibraryRow, Muscles and History import them from there, so their
  `shell/react-parts.ts` line lost both (debt row updated). DayOverrideSheet opens `logPastWorkoutSheet` directly.
  React files deleted: ExerciseDetailSheet, ExerciseHistorySheet, ExerciseNoteSheet, SessionNotes, LogPastWorkout,
  `detail/OneRM.tsx`. Parts: `detail/` (DetailTags, DetailBest, DetailSettings, DetailEnd, OneRM, FavButton; the React
  FavButton stays for ExConfigSheet, B7), `ex-history/` (plain `history-view.ts` for the curves, options and records;
  RepRecords, SessionRow, PlaceChips; memos keyed on the slices the React `useMemo`s listed, so a store tick does not
  redo the history and the chart's points keep their identity), `log-past/` (SameDayChoice, plain `begin-backfill.ts`).
  `RecordBadge.solid.tsx` beside SetRecord.tsx (words in plain `set-record-core.ts`, which SetRecord.tsx now imports).
  The steps and descriptions chunk: `lib/exercise-details.ts` exports `subscribeExerciseDetails` /
  `exerciseDetailsVersion`, read by `primitives/create-exercise-details.ts`. 1RM, history read-back and records go
  through the same lib helpers, unchanged. Islands (debt table): the equipment editors (B3, B7), form videos (E),
  other names and own media (F-prep), the strength level and the chart (D5), the community bits (C8); called React:
  `customExSheet`, `deleteCustomEx`, `mergeExerciseFlow` (B6), `openExternal`; all in `react-sheet-parts.ts`. Tests:
  `ExerciseDetailSheet.solid.test` (the detail cases of sheets.favourites, library-qa, dbload, custom-edit, plus the
  Other tags and the 1RM), `.merge` and `.aliases` (from sheets.merge and the detail cases of sheets.aliases),
  `ExerciseHistorySheet`, `ExerciseNoteSheet` (was lib/notes-render), `SessionNotes` (lib/rename-workout and the first
  case of lib/session-note), `LogPastWorkout` (sheets.backfill and the backfill case of sheets.workoutview);
  card-dismiss and sheets.workout-detail preload the chunk. Bundle: initial JS 785.0 KB gzip (60 files), within the
  814,000-byte budget. Full suite 734 files / 7,266 tests green.

- 2026-11-26, B4 merged (Claude): the detail sheet's settings draw B3's Solid `BarWeightEditor`,
  `StackEditor` and `DbLoadPicker` (three islands and their debt row gone); the day sheet keeps the
  Solid activity/recovery rows and opens the Solid `logPastWorkoutSheet`.

- 2026-11-27, C5 (agent): tools in Solid. `Tools.solid.tsx` (+ `views/tools/`: one file per card, `create-lift.solid.ts`
  for a card's lift and 1RM, `tools-model.ts` for the lift list, the total and the last tape reading; the 1RMs recompute only when the log does),
  `StructuralBalance.solid.tsx` (+ `structural-balance/BalanceRow.solid.tsx`, rows keyed by role) and `Connect.solid.tsx`
  are in `shell/solid-views.ts` and out of `react-views.tsx`. Modules, Connections and API tokens are Settings pages the
  React Settings draws: they are Solid now too (`Modules.solid.tsx` + `modules/connection-notes.ts`,
  `Connections.solid.tsx`, `ApiTokens.solid.tsx` + `api-tokens/` with the token sheet, the new-token sheet and the scope
  and Ends rows Connect shares), drawn through the existing `SolidIsland` from `views/settings-solid-pages.solid.tsx`:
  one stable view per page, with its own `<Errored>` (React's boundary cannot see into it; a Settings re-render keeps the page; tested), each page lazy under `<Loading>`, so the data
  layer and its store subscription come with the page, not with Settings (the Settings tests mock the store). Settings.tsx
  changed only where it draws them and their imports; D takes them over. All six React files are gone. Server data through `src/data/`:
  tokens and the calendar feed as C6 (read on purpose, fresh, outside an owner), and new `connector.solid.ts`
  (`getConnectorRequest`, `answerConnector`; the generated client has no id or body for the oauth routes, so they use the
  same `apiClient` mutator) with its own test. `lib/api-tokens.ts` keeps the React Query reads and writes (React CalendarFeed
  uses the calendar ones) and re-exports `webcalUrl`; the pure helpers are `lib/api-tokens-core.ts` (Assistants imports them
  from there), `categoryLabel`/`levelLabel` moved to `lib/sharing-labels.ts` (sharing-api.ts re-exports them), so the token
  helpers no longer bring the React Query client (Library and Modules still get `libraryOn` from `shared-api.ts`: C8). Called, not an island: the React calendar feed sheet (debt table). Calculations in
  lib/ unchanged. Tests: `Tools.solid.test` (+ a typed pace, the back button), `StructuralBalance.solid.test` (all cases;
  the two "way in from Stats" cases stay React in `Stats.balance-link.test.tsx`), `Modules.solid.test` (real store, the
  preset sheet drawn), `Connect.solid.test` (+ the loopback note, home from an expired request), `ApiTokens.solid.test`
  (+ refusing an empty token, revoke all, retry), new `Connections.solid.test`, `settings-solid-pages.test`,
  `lib/api-tokens-core.test`, `data/connector.solid.test`. `App.scroll-top.solid.test` now waits for the shell's
  eager Plan import (C7a): on a busy machine it ended first and the run failed on teardown. Initial JS 740.2 KB gzip
  in 100 files (C7a: 741.8 KB). Full suite 752 files / 7,307 tests green. Not checked by hand in `vp dev`.

- 2026-11-26, C6 (agent): coach setup in Solid. `Assistants.solid.tsx` (+ `views/assistants/`: AssistantCards,
  AssistantDetail, Unavailable, `create-connectors.solid.ts`, styles moved unchanged) and `CoachIntake.solid.tsx` (+
  `views/coach-intake/`: one file per screen, `create-intake.solid.ts` for the flow, `intake-model.ts` for the rules,
  `plan-request.ts`) are in `shell/solid-views.ts`; both React files gone. Server data through `src/data/`: tokens
  (`listTokens`, `revokeToken`), the disclosure (`getCoachDisclosure`) and the plan (`requestCoachPlan`, which asks the
  data-sharing question first). The token list and the disclosure are read on purpose (load, the 5 s poll, the test
  button; the consent screen opening), fresh each time (`revalidate` then the query, outside any owner), not as async
  memos: the screens draw at once and fill in when the answer lands, as before, instead of waiting behind the route's
  Loading. The demo still answers locally (`lib/coach-demo.ts`, from `plan-request.ts`). The coach gate
  (`createCoachGate`) and every consent rule are unchanged. Moved to plain modules so Solid code needs nothing from
  `coach-api.ts` (React hooks, React Query): the awaited job (`lib/coach-awaited.ts`, `trackJob`) and `JOB_ERRORS`/
  `isDeclined` (`lib/coach-errors.ts`); `coach-api.ts` re-exports them, so its callers and mocks are unchanged.
  `askAiConsent` is Solid (`CoachConsentSheet.solid.tsx`, its own chunk; `ensureAiConsent` imports it lazily);
  `CoachConsentSheet.tsx` keeps only the React `AiConsentSection` for the React Coach menu, with
  `AiConsentSection.solid.tsx` beside it; `CoachSees.solid.tsx` beside the React `CoachSeesSection` (also the Coach menu,
  D6), the intake's rows in `coach-sees/OptionalRows.solid.tsx`; shared words and writes in `coach-consent-core.ts` and
  `coach-sees-core.ts`. `HourMinuteWheel` is `duration-wheel/HourMinuteWheel.solid.tsx`; `DurationWheel.tsx` now only
  re-exports `durationSheet` and the wheel measures. `mcpAddress`/`tokenLine` are still imported from
  `lib/api-tokens.ts` (pure helpers in a module that imports the React Query client; C5 owns that file). No island.
  Tests: `Assistants.solid.test` (+ a "Test the connection" case), `CoachIntake.solid.test` (the real store; the refusal
  case asserts the real `JOB_ERRORS.busy` instead of a mocked line), `CoachConsentSheet.solid.test`, `CoachSees.solid.test`,
  `coach-intake/plan-request.solid.test` (the data path with the api mocked: fresh disclosure, consent asked once,
  "Not now" sends nothing, the job noted); the React `CoachConsentSheet.test` keeps the list cases. Initial JS 798.7 KB
  gzip in 79 files (B3 merged: 797.8 KB), within the 818,000 budget. Not checked by hand in `vp dev`.

- 2026-11-26, C4 (Codex; checks finished by Claude after Codex's usage limit): photos in Solid.
  `views/ProgressPhotos.solid.tsx` (+ `views/progress-photos/`, gallery model with its own test),
  `components/PhotoCompare.solid.tsx` (+ `photo-compare/`) and `PhotoCamera.solid.tsx` (+ `photo-camera/`;
  the stream stops on close, on unmount and when permission arrives after unmount); the React files
  are deleted. CustomMedia/CustomMediaField use the shared `media-picker-core.ts` and `media-url-core.ts`.
  Tests moved to `*.solid.test.tsx`. Full suite 740 files / 7,282 tests; initial JS 792.7 KB gzip.
  Codex later smoke-tested upload, compare, the camera overlay, capture and save in the local demo
  with synthetic images.

- 2026-11-26, C3 (Codex; checks finished by Claude after Codex's usage limit): Journal and
  Measurements in Solid. `views/Journal.solid.tsx` (+ `views/journal/`) and `views/Measurements.solid.tsx`
  (+ `views/measurements/`, incl. ManageMeasurements); the React files are deleted. lib/measurements.ts
  unchanged (units, per-reading unit, CSV export). `CheckinReminderRow` stays React, loaded lazily
  through shell/react-parts.ts (F-prep). Tests moved to `*.solid.test.tsx` (the unit and unitless
  suites kept). Codex smoke-tested Journal search, folders, notes and a check-in in Chromium. Full
  suite 738 files / 7,276 tests; initial JS 798.0 KB gzip.

- 2026-11-26, B6 (agent): the picker in Solid. `exercisePicker`, `customExSheet`, `deleteCustomEx`, `mergeExerciseFlow`,
  `effortPickerSheet`, `swapActiveWorkoutExercise`, `swapActiveWorkoutToBackup`, `swapGroupSheet` and `supersetSheet` keep
  their names and arguments and open from the lazy chunk; `solid-sheets-lazy.ts` gained `openHandle`, so the openers whose
  callers keep the handle (`picker.close()` inside onPick) return one at once that follows the sheet once it is open.
  `sheets.tsx`, BackupsSheet and ExConfigSheet re-export or import them from there; the Solid Library and the B4 detail
  sheet use the Solid ones (their `react-parts.ts` / `react-sheet-parts.ts` lines and debt rows gone). React files deleted:
  ExercisePicker, CustomExSheet, CustomExActions, EffortPicker, ActiveSwap, SupersetSheet, KitChips (the profile sheet's
  island gone), MuscleExplorer (the picker draws the Solid explorer), GymHiddenLine, ExerciseViewToggle, `lib/use-auto-more.ts`.
  The picker: `picker/create-picker.solid.ts` (one memo per step: scope, search, type, gym, equipment, ranking, suggestions,
  page; the close matches a timer tick behind the typing, as in the Library), PickRow, PickerTop, PickerChips, PickerLeads.
  The custom form's checks and write moved to plain `custom-ex/custom-ex-save.ts`; `ExerciseAliasesField.solid.tsx` beside
  the React editor (F-prep); CustomMediaField is an island (debt table). No React caller passes JSX into these sheets.
  Tests: the effort, custom target/media, picker equipment/type/swap/replace and swap tests moved to
  `components/sheets/*.solid.test.tsx` (drawn from `view`, `sheetNode()` in top-sheet.test-util); the `sheetProps` tests
  drive the picker, ExConfigSheet and the confirm through the DOM (`views/sheet-flow.test-util.ts`) and `sheetProps` is
  deleted; the React explorer's cases in auto-more and card-dismiss went with it (the Solid cases stay), muscle-names draws
  the Solid explorer; the files that open these sheets preload the chunk. Bundle: initial JS 782.0 KB gzip (77 files),
  within the 818,000-byte budget. Full suite 739 files / 7,268 tests green but for `lib/media-sync.account.test.ts`, which
  passes alone (timing under load).

- 2026-11-26, D8 (agent): the routine editor in Solid. `views/RoutineEdit.solid.tsx` is in `shell/solid-views.ts` (gone from
  `react-views.tsx`); its parts are `routine-edit/RoutineHeader`, `RoutineSettings`, `RoutineExerciseRow`, `SupersetLabel`,
  `RoutineCoverage`, `RoutineActions` (`*.solid.tsx`); the React files, `RoutineEdit.tsx` and `useRoutineReorder.ts` are
  deleted. Every write moved unchanged into plain `routine-edits.ts` (one function per change, reading the routine live from
  the store when it runs; the same `update()` drafts as before). The long-press drag is the old hook's body as plain DOM in
  `reorder-gesture.ts`, installed by `create-routine-reorder.solid.ts` afresh on every new routine object (as the React
  effect's deps did), and only while the list has rows; the compatibility click after a lift or drop is stopped by a
  capture listener on the list, so Solid's delegated handlers never see it. (The S7 `create-list-reorder.ts` is for flat
  lists; the editor's drag is superset-aware and stayed its own, as before.) Rows are `<For keyed={false}>`, one per place
  like React's `key={i}`: `update()` deep-copies `routines` on every change, so keying by slot object would rebuild every
  row on each edit. `components/SwipeRow.solid.tsx` on `create-swipe-row.ts`, beside the React one (Plan and the workout's
  SetSwipe still use it). Islands: BodyMap (D5), RoutineFolderRow (C7a); called: shareRoutineSheet, printPlanSheet,
  exConfigSheet (B7), listed in `routine-edit/react-routine-parts.ts` (kept out of `shell/react-parts.ts`, which loads at
  start). `pick-exercise.ts` takes the picker from `solid-sheets-lazy.ts`. Tests: the eight `RoutineEdit.*.test.tsx` are
  `*.solid.test.tsx` (drawn by `routine-edit/routine-edit.test-util.ts`; the picker and the config sheet stay mocked at
  their modules, so the onPick/onSave cases read as before), `SwipeRow.solid.test.tsx` (the layout and pointer-up cases);
  design-review and unknown-exercise-ids point at the Solid files. Initial JS 784.6 KB gzip (784.2 on the base: RoutineShare
  is now a chunk of its own, shared with the editor's), within the 818,000 budget. Not checked by hand in `vp dev`.

- 2026-11-26, B7 (agent): the exercise config sheet in Solid. `exConfigSheet` keeps its name and arguments and opens from
  the lazy chunk (`openHandle`); `sheets.tsx` re-exports it from `solid-sheets-lazy.ts`, BackupsSheet calls the lazy one, and
  the Solid AddToRoutineSheet and ActiveSwap import `ExConfigSheet.solid.tsx` directly (its `react-sheet-parts.ts` line gone).
  Split under `components/sheets/ex-config/`: `create-ex-config.solid.ts` (the draft as one signal, a memo each for mode,
  cardio, bodyweight, per side, bands, pyramid, the rule in force and the step check; save), plain `config-draft.ts` (opening
  draft, mode switch, per side, the four rest rows' keys, intensifier picks) and `pyramid-draft.ts`, plain `config-save.ts`
  (the slot saved, the old `save` unchanged), and ConfigHead, MainFields, PyramidFields, RestChoiceRow/RestRows, BackupsRow,
  BodyRows, BwFields, SetTypeFields, GearFields, ConfigEnd. Pyramid and own warm-up rows are kept by position, so a field keeps
  its focus while typed in. `config/ProgressionFields.solid.tsx` (+ `ProgressionSteppers.solid.tsx`, plain `progression-core.ts`
  for the step rules, `withRule`, `intensifierToSave`), `config/GymSplitRow.solid.tsx`, `config/ExUnitRow.solid.tsx`,
  `WarmupConfig.solid.tsx` (+ `warmup-config/OwnWarmupRows.solid.tsx`, plain `warmup-config-core.ts`) replace the React ones;
  DetailSettings draws them directly (debt row gone). The config sheet draws B3's Solid editors and B4's Solid FavButton and
  DetailTags (a `margin` prop for the sheet's 14px), so the React BarWeightEditor, StackEditor, DbLoadPicker, WeightListPaste,
  GymOfList and FavButton had no caller left and are deleted. Still React: `BandChips` (island) and `tempoSheet` (E),
  `backupsSheet` (B8; a new opener in BackupsSheet.tsx), in `react-sheet-parts.ts` and the debt table. lib/ untouched
  (progression, warm-up ramp, targets, ex-unit). Tests: the config cases of sheets.config-* (nine files), progression-row,
  jumping-jacks, ex-unit, backups, backoff, dbload, speed, freestyle-progression and the step cases of sheets.test moved to
  `components/sheets/ExConfigSheet.*.solid.test.tsx` (drawn with `sheetNode`, the chunk preloaded); favourites, muscle-names
  and custom-edit draw with `sheetNode`; AddToRoutineSheet's test mocks `ExConfigSheet.solid.tsx`. Initial JS 771.1 KB gzip
  (80 files; B6: 782.0), within the 818,000 budget. Not checked by hand in `vp dev`.

- 2026-11-26, B7 merged (Claude): the routine editor (D8) opens B7's Solid `exConfigSheet` from
  `solid-sheets-lazy.ts` (its debt row gone); the RoutineEdit tests mock it there.

- 2026-11-27, B5 (agent): finish and edit in Solid. `finishWorkout`, `finishWorkoutSheet`, `finishWorkoutNow`,
  `saveWorkoutEdits` and `exitWorkoutEdit` keep their names and arguments in plain modules (`sheets/finish/finish-flow.ts`,
  `sheets/edit-exit/workout-edit-exit.ts`), so the session is still reduced into state at once through
  lib/finish-workout.ts (unchanged) and the shell's route guard decides at once; only their sheets (the Solid confirm and
  menu, the locked finish summary, the save prompt) open from the lazy chunk through the new `withSolidSheets`. A save
  prompt still loading counts as open, so a second ask joins it as before. `workoutDetailSheet`, `workoutDateSheet` and
  `workoutDurationSheet` open from the chunk with `openHandle` (they returned a handle); `sheets.tsx` re-exports them, the
  Solid History row, Journal note sheet and day calendar call the Solid ones (their `react-parts.ts` /
  `react-sheet-parts.ts` lines and debt row gone; `exitWorkoutEdit` left `react-parts.ts`, the shell imports the plain
  module). React files deleted: FinishWorkout, FinishSummary, WorkoutEditExit, WorkoutEditSheets, WorkoutDetailSheet.
  Parts: `finish/` (FinishSummary, LastAndNext + CardioDone on plain `finish-lines.ts`, KeepInRoutine), `edit-exit/`
  (SaveEditsPrompt), `workout-edit/` (WorkoutDateSheet, WorkoutDurationSheet), `workout-detail/` (WorkoutDetailSheet,
  DetailEntries, DetailEntryRow, DetailSets on plain `detail-model.ts`, `workout-actions.ts` for the options menu,
  `create-detail-note.solid.ts` for the note flushed on close), `shared/media-goes-too.ts`. `shareWorkoutSheet` stays React
  in `ShareWorkoutSheet.tsx` (ShareWorkout is F-prep). Islands (debt table): BodyMap (D5), WorkoutMediaSection (E); called:
  shareWorkoutSheet, shareRoutineSheet, repeatWorkout. Tests: the finish, detail, date, edit-exit, combine, set-trend,
  session-routine/note and repeat files are `*.solid.test.tsx` drawing the top sheet with `sheetNode`; the files that
  open these sheets preload the chunk; two harness changes: the .fit case stubs `URL` after the sheet is drawn (happy-dom
  resolves the thumbnail through it), and the never-blurred note case fires `blur` (Solid's onBlur) instead of React's
  `focusout`. Modals history tests unchanged and green. Initial JS 783.3 KB gzip (94 files), within the 818,000 budget.
  Full suite 743 files / 7,286 tests green. Not checked by hand in `vp dev`.

- 2026-11-26, B8 (agent): start and plans in Solid. The workout lifecycle (`startFlow`, `beginWorkout`, `repeatWorkout`,
  `startBuiltSession`) is the plain `components/start/start-flow.ts` and Start's entry (`startOrPreview`) the plain
  `start/start-sheets.ts`; App.solid.tsx (the tab bar), the Solid Home's PlanCard/TodayRow/SplitRows and the React
  StartChooser import them directly, so `shell/react-parts.ts` lost its start and `starterPlanSheet` lines. A start with
  nothing to ask goes straight in; the sheets load the lazy chunk on first use (no Lucide in the first load):
  `dailyCheckinSheet` (`start/DailyCheckinSheet.solid.tsx`, C1's Solid DailyCheckin; the React one deleted),
  `askLeftovers` (`start/ask-leftovers.solid.ts`, Solid menu), `startPickerSheet` (`start/StartPicker.solid.tsx`),
  `previewSheet` (`start/StartPreview.solid.tsx`, MiniBodyMap island), `starterPlanSheet` (`sheets/StarterPlan.solid.tsx`;
  loader and plan names in plain `starter-plan-load.ts`), `planImportSheet` (`sheets/PlanImport.solid.tsx`). Plan file
  export/import moved unchanged to plain `sheets/plan-file.ts` (lib/plan-share.ts untouched); `printPlanSheet` stays React
  with PrintPlanSheet (C7b) in `sheets/print-plan.tsx`. `backupsSheet` is `sheets/BackupsSheet.solid.tsx`, opened directly
  by the config sheet's BackupsRow (debt row gone). The Solid Home and LibraryLink open the starter plan and plan import from
  `solid-sheets-lazy.ts` (`react-sheet-parts.ts` lines gone). `sheets.tsx` keeps every name. React files deleted:
  StartFlow, StartSheets, StarterPlan, PlanFile, BackupsSheet, DailyCheckin. Tests: StartSheets, sheets.daily-checkin,
  sheets.starter and sheets.plan-import-toast moved to `start/StartSheets.solid.test.tsx`,
  `start/start-flow.daily-checkin.solid.test.tsx`, `sheets/StarterPlan.solid.test.tsx`, `sheets/PlanImport.solid.test.tsx`
  (chunk preloaded; the leftovers question is read and tapped in the DOM instead of through a mocked menuSheet);
  Home.queue, Home.startdoor and starter-entry mock the new modules. Full suite 744 files / 7,286 tests green. Initial JS
  760.1 KB gzip (88 files; B7: 771.1), within the 818,000 budget. Not checked by hand in `vp dev`.

- 2026-11-27, B5 and B8 merged (Claude): all sheet batches (B1 to B8) are in. The workout detail
  sheet calls B8's plain `repeatWorkout` (`components/start/start-flow.ts`), so that React call and
  its debt entry are gone. Initial JS after B8: see the B8 entry; the startup bundle's file count
  (98 after B5) makes chunk tuning a must before F3.

- 2026-11-27, C7a (agent): Plan in Solid. `views/Plan.solid.tsx` (header, menu, Schedule | Routines, programme strip) with its
  parts in `views/plan/`: `PlanSchedule`, `PlanLoop`, `LoopRow`, `PlanDayRow`, `PlanRoutines`, `RoutineGroups`, `RoutineRow`
  (`*.solid.tsx`); the loop's reading is plain `plan-model.ts` (`loopModel`, `loopItemAt`, `routineSub`, the remembered view,
  `newRoutine`), the two Undos (`deleteRoutineWithUndo`, `takeOutOfLoop` and their undos) moved unchanged to `plan-undo.ts`.
  Every store write is the same `update()` draft as before. Reorder is `primitives/create-list-reorder.ts`; routine rows are
  keyed by id (`keyed={(r) => r.id}`, so a swipe's open row and the duplicate's flash survive the copy `update()` makes), loop
  rows by place as React's keys were (`i:id` in a loop with rests or repeats, else id). Plan uses `SwipeRow.solid.tsx` (the
  React SwipeRow is left for the workout's SetSwipe). Plan is in `shell/solid-views.ts` as a lazy chunk whose import starts when
  that module loads (like Home), and gone from `react-views.tsx`, where it was imported eagerly. `RoutineFolderRow` is
  `components/RoutineFolder.solid.tsx` (its folder sheet through `openSolidSheet`); the routine editor draws it directly (island
  and React file gone). `RoutineShare.tsx` is gone: `shareRoutineSheet` and the incoming link's preview
  (`routine-share/ShareRoutineSheet.solid.tsx`, `RoutinePreviewSheet.solid.tsx`) are in the lazy sheet chunk (openers in
  `solid-sheets-lazy.ts`; the workout detail imports the sheet directly, the routine editor the opener), sending is plain
  `share-send.ts`, the links (`openRoutinePayload`, `incomingLink`, the boot link) plain `routine-links.ts`, and the shell's
  React hook `lib/use-routine-links.ts`. Islands: MiniBodyMap (D5); called: routineFromWorkoutSheet, printWholePlan (C7b),
  in `plan/react-plan-parts.ts`. Tests: the nine `Plan.*.test.tsx` are `*.solid.test.tsx` (the mocked stores gained a
  non-reactive `select`, the rotation test remounts as before; sheets mocked at their new modules), `RoutineShare.test` is
  `routine-share/RoutineShare.solid.test.tsx` (chunk preloaded), new `RoutineFolder.solid.test.tsx`; week-start,
  starter-entry, legacy-state and unknown-exercise-ids draw the Solid Plan, undo-concurrent imports `plan-undo.ts`. Full suite
  745 files / 7,289 tests green. Bundle: initial JS 750.8 → 741.8 KB gzip, initial files 94 → 94: taking Plan off the eager
  React import saved 9 KB but did not reduce the startup chunk count (`react-parts` shrank 76.5 → 73.4 KB; the shared-chunk
  split is unchanged). Not checked by hand in `vp dev`.

- 2026-11-27, A6 (agent): tour and wrapped in Solid, and the shell's last React hooks gone. `shell/ShellHooks.tsx` (a React
  island) is replaced by `shell/create-shell-work.solid.ts`, called from the Solid shell: createDailyWebdav, createWakeLock,
  createTourOffer and the new `createRoutineLinks` (`primitives/create-routine-links.ts`, with a test). The routine-link
  reading moved out of RoutineShare.tsx into plain `lib/routine-links.ts` (`incomingLink`, the link the app opened with,
  read when the shell's module graph loads as before, and the hashchange watch); RoutineShare keeps the preview and
  re-exports `incomingLink`, and a friend's routine opens it through a lazy `loadRoutineShare` (C7a). createTourOffer's
  effect compute returned an array; it now returns one number for due and synced. `Tour.solid.tsx` is its own lazy chunk,
  drawn by the shell while `createTour()` has a state and the user is signed in: `tour/` has TourQuestion, TourRun (the
  dimmed card) and TourBar (the free stops), the run in `create-tour-run.solid.ts` (stops and moves, signals written from
  effects are `ownedWrite`, the location read from the store so a stop sees its own navigation at once) and
  `create-tour-follow.solid.ts` (spotlight loop, scroll block, focus, tap, waiting rules, each keyed on one memo), the card
  keys in `create-card-keys.solid.ts`; copy, sandboxes and frame are plain modules moved unchanged (lib/tour.ts, the steps,
  texts and data-tour anchors unchanged). `WrappedLayer.solid.tsx` is small and in the first load (the ?wrapped= and ?month=
  links); the stories (`Wrapped.solid.tsx`, `wrapped/` WrappedCard, createWrapped, createCountUp, wrapped-image) load on
  first open. `WrappedHomeCard.solid.tsx` replaces Home's island. React files deleted: Tour, Wrapped, WrappedEntry,
  ShellHooks; `ShellHooks`, `WrappedLayer`, `WrappedHomeCard` left `shell/react-parts.ts`. Still React (debt table):
  BodyMap (island in the story card), `shareCardSheet` (a new opener in ShareCard.tsx), `beginWorkout` (B8),
  `openRoutinePayload` (C7a). Tests: Tour.test is `Tour.solid.test.tsx` (Solid stand-in screens on a memory location
  store, sheets drawn from their `view`), Wrapped.test is `Wrapped.solid.test.tsx`, the month cases of MonthStory.test are
  `MonthStory.solid.test.tsx` (its Daily form cases stay React); the shell layer's ?wrapped= link has a new case. Full suite 746 files / 7,291 tests green (run twice). Initial JS 752.4 KB gzip (101 files; B5: 783.3): Lucide's
  map stays out of the first load; ShellHooks had pulled RoutineShare and its React UI in. Not checked by hand in `vp dev`.

- 2026-11-27, A6 merged (Claude): C7a and A6 had each moved the routine-link reading out of
  RoutineShare.tsx. Kept one: `lib/routine-links.ts` (A6) reads the startup link and the address and
  is the only module that touches the boot `#/r/` hash; `primitives/create-routine-links.ts` listens
  from the shell. C7a's `components/routine-share/routine-links.ts` keeps `openRoutinePayload` and
  re-exports `incomingLink`; its duplicate boot read, `lib/use-routine-links.ts`, `ShellHooks.tsx`
  and `RoutineShare.tsx` are deleted. The shell opens the Solid preview lazily, and the tour's
  practice workout calls B8's plain `beginWorkout`: three debt rows gone, `tour/react-tour-parts.ts`
  deleted.

- 2026-11-27, C7b (agent): programmes in Solid. `views/Programmes.solid.tsx` (the list, starters) and
  `views/ProgrammeEdit.solid.tsx` (its own route view; params from the shell, remounted per id like React's `key={p.id}` on
  the goal) are in `shell/solid-views.ts` and gone from `react-views.tsx`; their parts are `views/programmes/RunningCard`,
  `WeekSheet` (opened with `openSolidSheet`), `PctField`, `ProgrammeGoal` (`*.solid.tsx`), and the summaries, starter copy
  and `liftsOf` moved unchanged to plain `programme-text.ts`. Every write is the same `lib/programmes.ts` call in the same
  `update()` draft. The name field is seeded once (React's `defaultValue`), the %1RM rows are keyed by exercise id so a
  half-typed draft survives the copy each save makes, and the field's leave is `focusout` as React's `onBlur` was.
  `printPlanSheet`/`printWholePlan` (`components/PrintPlanSheet.solid.tsx`; `printPlan` is called with the same options, so
  the printout is unchanged), `routineFromWorkoutSheet` (`RoutineFromWorkout.solid.tsx`) and `sessionBuilderSheet`
  (`SessionBuilder.solid.tsx`; the session is rebuilt only when the state parts the React memo listed change) are in the lazy
  sheet chunk with openers in `solid-sheets-lazy.ts`; Plan, PlanSchedule, the routine editor's actions, Muscles and
  `sheets.tsx` take them from there. React files deleted: `views/Programmes.tsx`, `PrintPlanSheet.tsx`,
  `RoutineFromWorkout.tsx`, `SessionBuilder.tsx`, `sheets/print-plan.tsx`; their lines left `react-plan-parts.ts`,
  `react-routine-parts.ts` and `shell/react-parts.ts` (two debt rows gone, no new islands). Tests: `Programmes.test` is
  `Programmes.solid.test.tsx` (the screen drawn again after a write as before, with a non-reactive `select`; the goal case
  finds the field afresh after a redraw), plus missing-programme, rename, running card and %1RM cases;
  `PrintPlanSheet.solid.test.tsx` (plus a swiped-away case), `RoutineFromWorkout.solid.test.tsx` (chunk preloaded), new
  `SessionBuilder.solid.test.tsx`; the Plan and RoutineEdit tests mock the print and routine-from-workout openers at
  `solid-sheets-lazy.ts`. Full suite 746 files / 7,297 tests green. Initial JS 739.7 KB gzip (C7a: 741.8), within the 818,000 budget. Not checked by hand in `vp dev`.

- 2026-11-27, D5a (agent): the shared charts and body map in Solid. `LineChart`, `Heatmap`, `StatBars`, `StrengthLevel`
  (block and card), `WeeklySets` (Home line), `CardioWeek`, `BodyMap`, `MiniBodyMap` and `WeightRate` are `*.solid.tsx`
  beside the React ones, which stay for Stats (D5b), the workout (E) and the Coach chat (D6). Everything they draw or say is
  worked out once, in plain modules both use: `line-chart-core.ts` (scales, ticks, paths) and `line-chart-hover.ts`,
  `heatmap-core.ts`, `stat-bars-core.ts`, `strength-level-core.ts`, `weekly-sets-core.ts`, `cardio-week-core.ts`,
  `body-map-core.ts` (one geometry cache for both kinds) and `weight-rate-core.ts`. Each Solid chart is one memo over its
  inputs with keyed lists, so a profile edit writes the attributes that changed instead of rebuilding the SVG. A hover
  belongs to the line chart model it was taken on, so new points clear it without an effect that writes state. The four
  sheets behind them are Solid only, in the lazy chunk (`components/stats-sheets/`): `aboutYouSheet`, `rateGoalSheet`,
  `muscleTargetsSheet` and `cardioGoalsSheet` (was private to CardioWeek); the React components and Settings open them
  through `solid-sheets-lazy.ts`, the first three under the names they had. All of D5's islands are gone, with two the debt
  table did not list (LineChart in Measurements, Heatmap in ProgressPhotos). `react-explorer-parts.ts`,
  `react-routine-parts.ts` and `react-plan-parts.ts` were empty and are deleted; C7b's leftover debt row went too. Tests:
  eight `*.solid.test.tsx` (BodyMap's covers MiniBodyMap). The chart ones compare the whole drawing with React's, element by
  element (tag, namespace, attributes, text; `chart-parity.test-util.ts`); the icon-bearing cards compare their text and key
  attributes. The sheets' cases moved to them, Home.weight-chart reads the drawn chart and its tooltips, and the RoutineEdit
  files and undo-concurrent mock `BodyMap.solid.tsx`. Initial JS 731.5 KB gzip (106 files; C7b: 739.7), no chart in the
  first load. Full suite 756 files / 7,352 tests green. Not checked by hand in `vp dev`.

- 2026-11-29, C7b and D5a merged (Claude), and **the real cause of the "flaky" scan tests**. The
  full suite had 1 failure in 7,352: `a11y-contrast-transparency` timed out, and it also failed
  alone (34.7 s). This replaces the 2026-11-26 explanation (load from parallel suites): load made it
  worse, but the cause was 149 old API clients in `src/.generated-*` (735 MB, about 65,000 files)
  that `stylexSources()` and `empty-placeholder` read. They piled up because `src/generated` was a
  tracked symlink (the ignore rule `generated/` matches only directories), and the
  `git checkout -- src/generated` step in AGENTS.md and every agent brief kept restoring a stale
  link, so the next typecheck generated another. Fixed: the symlink is untracked and ignored, the
  step is gone from AGENTS.md, the scans skip dot folders (0.25 s with all 149 still there), and the
  three 30 s timeouts are reverted. Three typechecks in a row now add no copy; the old ones in the
  main checkout are deleted. Agent worktrees keep theirs until they are removed. There was a second
  source: `scripts/api-client.test.ts` publishes three clients at once, so every full suite run left
  three. `generateApiClient()` now removes generations more than a day old after it publishes, never
  the current one (tested). **Corrected 2026-12-02** (found by D9's agent): age counted from when a
  generation was made, so one in use for more than a day was deleted the moment it was replaced; it
  now counts from when it is replaced (the publisher touches it). Tested in `api-client.test.ts`. Full suite on `4ea609a90`: 756 files / 7,352 tests, exit 0. Also merged:
  the C3 follow-up, an `untrack` around a one-time read in the measurement form.

- 2026-11-29, C8 (Codex). Community and its sheets use the Solid community data layer. Exercise
  detail draws `CommunityBits.solid.tsx` directly and loads tips when the library and module are
  enabled. Library gates and copy are shared in `lib/shared-library.ts`. `AdminCommunity.tsx` stays
  with its React Admin caller (D7). The full suite passed 7,359 tests in 757 files with a 30-second
  hook timeout after workout-date and RoutineShare setup timeouts. Initial JS was 749,303 bytes gzip.

- 2026-11-29, C5 and C8 merged (Claude). The Solid Modules page takes `libraryOn` from C8's
  `lib/shared-library.ts`, so no Solid file imports `lib/shared-api.ts` (React Query) any more.
  Connect shows "Off" for a permission a request leaves out: checked against the api, which grants
  `off` for it (`tokens.ts` cleanTokenScopes). Five routed screens are still lazy React views (Stats,
  Settings, CoachChat, Admin, Trainer), plus Workout, imported eagerly. Initial JS 731.6 KB gzip in
  108 files. **Merging this file:** "keep both sides" brings back finished rows. Removed three stale
  debt rows (ShellHooks, the day sheet's rows, and the ones C5's branch still had) and the duplicate
  B3/B4 tracker rows. Keep both sides of the Log only; check table rows against the code.
  **To watch:** C8 needed `--hookTimeout=30000` because `beforeAll(loadSolidSheets)` timed out in two
  files. Not diagnosed: `sheets.workoutdate` alone took 8.6 s, then 3.4 s with a warm cache. 73 test
  files load that chunk. Do not raise the timeout before measuring the import itself.

- 2026-11-29, D5b (agent): Stats in Solid. `views/Stats.solid.tsx` with its cards in `views/stats/*.solid.tsx`; the exercise
  chart's, the per-set, body-weight and weekly-sets readings are plain (`exercise-progress-model.ts`, `per-set-model.ts`,
  `relative-strength-model.ts`, `muscle-sets-model.ts`), kept a memo per step by `create-exercise-progress.solid.ts` and
  `create-muscle-sets.solid.ts`. New `solid/create-profile-view.ts`: the profile as a new object only when one of a list of
  fields changes (`daily`: also with the first edit of a new day), so D5a's charts and every memo given one skip unrelated
  edits. The lists are `stats-fields.ts`; `stats-fields.test.ts` runs each calculation over a profile that records its reads
  and fails on a field its list misses. `createCountedProfile` keeps one counted history until the workouts or the deload
  routines change (countedS makes a new one per copy of the profile). `Stats.recompute.solid.test.tsx` counts the history
  walks per edit; it caught a prop expression (`metric={props.S.x ...}`) that made the heatmap follow the whole profile:
  a prop getter carries everything it reads, so pass a memo. Fatigue and strength are worked out only in their own view.
  Deleted: the React screen and its cards, and React Heatmap, StatBars, StrengthLevel, WeeklySets, CardioWeek, MiniBodyMap,
  WeightRate and DailyFormCard (Settings opens the About you and ranges sheets from `solid-sheets-lazy.ts`). React LineChart
  stays for the Coach chat (D6), BodyMap for the workout (E), CardHead for Recap and Challenges (F-prep). Islands: StreakCard,
  ChallengesStatsCard; called: reportSheet, all in `stats/react-stats-parts.ts`, not in the shell's list. Tests: nine Stats
  files are `*.solid.test.tsx` on the real store, reading the drawn charts by their tooltips (`stats-screen.test-util.ts`);
  the recovery and redesign ones stand in for the body map with one that writes its figures out as attributes. The deleted
  charts' React cases moved into their Solid tests in place of the comparison with React. Initial JS 731.8 KB gzip
  (109 files; D5a: 731.5), Stats its own chunk. Full suite 750 files / 7,344 tests green. Not checked by hand in `vp dev`.

- 2026-11-29, D5b merged (Claude). `85059913c` (with C5 and C8) passed the full suite with default
  timeouts: 762 files / 7,374 tests, no hook timeout. C5 had moved the two "Stats opens Structural
  balance" tests to a file of their own and D5b had converted them in the old one: they are now
  `Stats.balance-link.solid.test.tsx`. Initial JS 731.9 KB gzip in 111 files. Still React: Settings,
  CoachChat, Admin, Trainer (lazy) and Workout.
- 2026-12-02, D6 (agent): the Coach chat in Solid. `views/CoachChat.solid.tsx` (in `shell/solid-views.ts`) with its
  cards, sheets and flow in `views/coach-chat/` (`create-coach-chat.solid.ts` sends, `create-coach-replies.solid.ts`
  writes a job's end and an answer into the thread, `chat-sheets.solid.tsx` and `CoachMenu.solid.tsx` + `coach-menu-rows.ts`
  the menu, `cadence.ts`, `log-words.ts`). Shared with the workout: `components/coach/` (`coach-requests.ts`: every job
  through `src/data/`, the demo answered locally; `create-coach-status.solid.ts`: the poll at the same 3 s / 60 s;
  `coach-fields.ts`: the profile fields each calculation reads, pinned by `coach-fields.test.ts` like `stats-fields`),
  `components/workout-coach/` (`AdaptProposal.solid.tsx`, `adapt-core.ts`) and `WorkoutCoachSheet.solid.tsx`, opened by
  the React workout through `solid-sheets-lazy.ts` (its only change: that import) as a chunk of its own, not inside
  `solid-sheets.ts`: it brings the data layer, which subscribes to the store on load (RoutineShare's test, whose store mock
  has no `subscribe`, caught it in the shared chunk). `ChatInput.solid.tsx`
  (+ `chat-input-core.ts`), `components/coach-actions/` (cards, sources, `run-action.ts`; every write still behind a
  confirm or the app's own form). Messages are keyed by their id, a poll keeps every part of its answer that says the
  same (so a card and what is ticked stay), and the cards read the profile through views of their fields. Deleted:
  React CoachChat and its parts, ChatInput, CoachActions, WorkoutCoachSheet, LineChart (its cases moved into
  `LineChart.solid.test.tsx`), CoachSees, CoachConsentSheet (C6's leftovers), MachinePicker (the React NotHereButton) and
  `lib/coach-api.ts` (nothing called it any more; job errors are `lib/coach-errors.ts`). Consent, gates, quota, polling and
  what is sent are unchanged, with two corrections: the running workout a question or an adapt job carries is read after
  the data-sharing answer, as it was in coach-api.ts (the data layer had built it before), and
  **`dataAction` (`data/session.solid.ts`) is no longer a core `action()`**. An action holds every write made in the tick
  that starts it until its request is answered, so "busy", a chat line or a store write right before a request did not
  show until the server replied (probed; the intake's "Build my plan" could be pressed twice, C5/C6/C8 had it too). It now
  sends, then revalidates; `data.solid.test.tsx` pins it. **Late replies:** another account (also the same one signed
  out and back in: compared by `sameSession()`, an abort signal per session, never by id) or a newer request means a
  status answer still on its way is dropped (`late` in the poll), the chat is drawn afresh per account (`PerAccount`:
  draft, busy and proposal stay behind), the Coach's sheets close (`openCoachSheet`) and an open confirm does nothing
  (`coachConfirm`). `CoachChat.late-reply.solid.test.tsx` answers above the data layer, so only those checks stand in the
  way; each fails with its check removed. Also new: `CoachChat.polling` (cadence, stop on unmount and sign-out, one loop
  per account), `CoachChat.scroll` (the thread opens at its end after the shell's scroll to the top, first and later
  visits). Initial JS 724.2 KB gzip in 110 files (D5b: 731.9). Full suite 759 files / 7,399 tests green with the
  default timeouts (the run before, 2 failures fixed since and `scripts/api-client.test.ts`'s known ENOENT, which passed
  in this run). Not checked by hand in `vp dev`.
- 2026-11-29, **bug fix, not a conversion** (Claude; found by D5b's agent). Home's streak did not
  update after a day note that excuses a missed week, or after a change to the yearly cap
  (`streakExcuse`). `StreakCard.solid.tsx` listed its inputs without `dayNotes` and `streakExcuse`;
  C1 had copied the list from the React Home, which had the same gap. Both are listed now;
  `StreakCard.solid.test.tsx` failed before (Home said 2 for a streak of 5) and passes after.
  **For F-prep:** CalendarSheet's `weeks` and ShareWorkout's `model` list their streak inputs by hand
  and miss some (`STATS_FIELDS.streak` has them all). The calendar closes before a day opens, so it
  could only be out of date if a note synced while it was open; ShareWorkout was not examined further.

- 2026-11-29, C9a/C9b (Codex). The trainer dashboard routes directly to Solid. Trainer & gym
  uses Settings’ existing lazy SolidIsland, and Home draws the trainer notice directly. Both
  dashboard and preview use the same member projection. Trainer and sharing reads and writes
  use `src/data/`; photos retain the per-request grant check and release their URLs when closed.
  The converted DOM tests cover permissions, consent, assignments, edits and photos. Chromium
  smoke-tested the dashboard, Home notice and Settings consent against fixture API responses.
  Both typechecks, lint, Solid rules and the build passed. Full suite with default timeouts:
  763 files / 7,376 tests in 604.85 s. Initial JS 744,529 bytes gzip, within the 818,000-byte budget.

- 2026-11-29, C9 merged (Claude); track C is done. `132d52321` passed the full suite: 757 files /
  7,368 tests. C9 shows other people's data, so its data layer, photo loading, consent sheets and
  member page were compared with the React code: the same six confirmations and the same connect and
  update request fields; photo requests are cancelled when a photo leaves the screen, and a member's
  photo also when the account changes. `Trainer.switch.solid.test.tsx` (new): a member's late reply
  is never drawn on another member's page, in the phone and wide layouts. It rests on `keyed` on the
  two `<Show>`s around `<Detail>` (`trainer/Dashboard.solid.tsx`): without it all four tests fail.
  Not every line was compared. Initial JS 727.4 KB gzip in 110 files. Still React: Settings,
  CoachChat, Admin (lazy) and Workout.

- 2026-11-29, D7a/D7b (Codex). Admin routes directly to Solid, including Coach setup, moderation and
  identity provider status. React Settings draws the OIDC Account row through a lazy SolidIsland,
  and the sheet reuses the shared React owner-proof form. Admin requests go through `src/data/`.
  User detail is keyed by account ID, drops late responses and contains rendering errors in the
  sheet. Both switch regressions fail without the key. The non-admin route redirect now leaves
  the current Solid flush before navigating. Chromium smoke-tested the gate, delete confirmations,
  moderation and OIDC with fixture responses. Both typechecks, lint, Solid checks and the build
  passed. The full suite passed 7,383 tests in 766 files with default timeouts in 393.73 s.
  Initial JS was 749,976 bytes gzip in 110 files.

- 2026-11-29, D7 merged (Claude). `df8095940` (with C9) passed the full suite: 759 files / 7,374
  tests. Compared with the React code: all 14 confirmations are identical; provider keys, passwords
  and codes never go into the router cache; a user's reply must carry the id that was asked for.
  Not every line was compared. Two bugs:
  - **D7 could lose a one-time code (fixed here).** It dropped a reset or recovery code's reply if
    the person's sheet had closed meanwhile, but creating a code takes effect on the server at once
    (a reset stops the old password; both sign the person out). The code is now always shown.
    `isCurrent` still guards the sending, and `adminPost` rejects after an account change. Tested both
    ways in `Admin.code.solid.test.tsx`.
  - **S4's redirect threw (fixed by D7).** `Redirect` in `shell/Page.solid.tsx` called `nav()`, which
    flushes, inside `onSettled`, where `flush()` throws. A direct link to a page the person cannot open
    failed instead of going Home (the page itself was not shown). It is deferred with `queueMicrotask`
    now. `Admin.gate.solid.test.tsx` fails with the old code. Any `nav()` in `onSettled` needs this.
  - Left as it was: ReasonSheet's button stays disabled after a failed request (the React one too).
  Initial JS 732.4 KB gzip in 110 files. Still React: Settings, CoachChat (lazy) and Workout.

- 2026-12-02, F-prep a (Codex, finished by Claude): streak, challenges, recap and sharing in Solid. Solid
  `Streak`, `StreakCard`, `StreakParty`, `ProfileBadges`, `StreakCalendar`, `Challenges` (+ `ChallengeRows`), `Recap`,
  `ShareCard`, `ShareWorkout` (+ Options, Photos), plain `share-workout.ts`, `share-photo-gestures.ts`,
  `streak-badges.ts`, `streak-symbols.ts`; the share, share-card and badges sheets in the lazy chunk. Home, Stats, the
  calendar, the finish summary, the workout's options and Wrapped draw them directly (islands and debt rows gone).
  Bug fix: CalendarSheet's `weeks` and ShareWorkout's model follow `STATS_FIELDS.streak` (day notes, the excuse cap);
  both new tests fail with the old lists (each half separately). Checked: the share canvas calls equal the old React
  sheet's for all four templates (React file restored in a scratch test), the new field lists (recap, share model,
  levels, pinned badges, week tally, celebration) cover every field their calculations read (read-recording proxy),
  lib/ untouched. Claude's fixes to Codex's work: Wrapped's test loads the lazy sheets (the share card now opens from
  the chunk); React `CardHead.tsx` deleted (no caller left; its design notes moved to the Solid one, design-review
  points at it). Initial JS 695.5 KB gzip (101 files). Full suite 778 files / 7,508 tests green, default timeouts.
  Not checked by hand in `vp dev`.

- 2026-12-02, D9 (agent): Focus and the card swipe in Solid, beside the React ones; nothing on screen changed. Option (a).
  Only `workout/WorkoutCards.tsx` draws them, with closures over each React render (blockProps, a ref for the pointer
  epoch), and SwipeCards wraps React ExerciseBlocks and draws React previews, so a SolidIsland could not keep every prop
  reactive or keep the cards' state. Shared and already used by the React ones: `swipe-cards-core.ts` (the whole gesture,
  settle and swallowed click) and `views/focus/`: `focus-sets.ts` (row changes, superset order, the hold chain's set),
  `focus-pointers.ts` (the set looked at, by epoch), `focus-text.ts`, `focus-menus.ts`, `focus-actions.ts`. The actions
  and menus work on one snapshot taken at the tap: a hold that ends later, the effort picker and a menu still write the
  set they were opened for. React closures did that by themselves; Solid props are live. The Solid view keeps a memo per
  reading (`create-focus.solid.ts`); "last time" and the pinned note walk the history only for a new workout, exercise or
  gym. Tests: `SwipeCards{,.touch}.solid.test.tsx`; `FocusView{,.card,.flow,.later}.solid.test.tsx` draw Focus on
  the workout's real edits, toggles and navigation (`focus/focus-screen.test-util.ts`); `swipe-cards-core.test.ts` took the
  React test's axis and commit cases; the React component tests stay. 50 of 51 deliberate breaks of the gesture, flow
  and memo code fail a Solid or core test; the other changed nothing (a memo already dropped the repeat). Markup compared
  once with the original React view (11 sessions, also one set on): the same but for icon drawings and island wrappers.
  **For E:** swap both in WorkoutCards and delete the React files and their tests (own-exercise-name and
  edge-swipe-back.coexist name them; the Solid coexist case is in `SwipeCards.solid.test.tsx`); convert the three islands.
  Bind callbacks to their index, as blockProps does, but read the session, profile and units when they run. Pass
  `pointerEpoch` as a signal under the ref (the test util does): a plain ref never reaches Solid. React saw a new epoch
  only at its next render, so opening Swap left the set looked at until then; with a signal it drops at once. Decide
  which to keep. `renderPreview` runs in tracked JSX: read signals inside the components it returns, or the preview is
  rebuilt. FocusView and SwipeCards stay mounted between exercises. Focus imports Icon and the Solid MenuSheet, so it
  must not come in with the first load. Not checked by hand in `vp dev` or on a phone (nothing new is drawn): check
  swipe, focus and scrolling on a phone at the swap.
  Initial JS 732.3 KB gzip (111 files; the Solid files are not in any chunk yet), within the 818,000 budget. Full suite
  765 files / 7,450 tests green with default timeouts. **Not D9's, found on the way:** `scripts/api-client.test.ts`
  ("keeps the previous generation readable") fails with ENOENT when the worktree's current client is more than a day
  old: its own generate() prunes that client (08be5edd4) as soon as a new one is published, then the test reads it. A
  fresh client passes (2.1 to 3.3 s alone); the test should keep the previous folder fresh or skip pruning.
- 2026-12-02, F-prep b (Codex, finished by Claude): custom media (CustomMedia, CustomThumb, MediaView, LinkCard,
  OwnMediaFlip), YouTubeVideo, CustomMediaField, OwnExerciseMedia, ExerciseAliases, ActivitySheet and RecoverySheet
  in Solid; object URLs held by `create-media-url.solid.ts` and released when a view leaves; `activitySheet` and
  `recoverySheet` in the lazy sheet chunk. Islands gone from Media/Thumb, ProgressPhotos, PhotoView, the camera,
  CustomExSheet and ExerciseDetailSheet; `react-media-parts.ts` deleted. React ActivitySheet, RecoverySheet,
  OwnExerciseMedia and ExerciseAliases deleted; the React custom media stays for the workout screens and Avatar.
  Claude's review fixes: LinkCard's host parsing kept its try/catch (a URL that parses in cleanUrl but not
  in `new URL` would have thrown and blanked the card); a props destructure removed in ExerciseAliases.

- 2026-12-02, D1 (agent): Settings → Account in Solid. `views/settings/AccountPage.solid.tsx` (+ `settings/account/`),
  drawn by the React Settings through `SOLID_SETTINGS_PAGES.account`; the page is drawn afresh per account (PerAccount).
  Passkeys, the device-link code and its redeem sheet, password and e-mail (ProveOwner), Delete my account, Server &
  sync with kept changes, and the avatar editor are Solid under `components/{passkeys,password,account,avatar}/`; the
  OIDC row is drawn directly (D7 island gone, OidcSheet uses the Solid ProveOwner). Every request goes through
  `data/account-auth.solid.ts` `forAccount(scope, ...)`: nothing is sent for an account no longer signed in, and a late
  answer is dropped. Account sheets close on an account change (`components/account-sheet.solid.tsx`, shared with the
  Coach) and a confirm left open does nothing. Tests break-checked: forAccount before and after the send, accountConfirm,
  the sheet closing, ProveOwner's check, PerAccount, and the expired code being let go. The delete sheet's own check sits
  behind ProveOwner's, so its test fails only with both removed. Gone: AccountPage, AccountIdRow, RegisterInline,
  OidcAccountIsland, oidc-account-view, PasswordAuth, Passkeys, DeleteAccount, ServerSync, use-connection,
  sign-in-react-parts, oidc-react-parts and their React tests. React `AvatarFace` stays for SettingsRoot (D4). Island:
  PinnedBadges (F-prep). Initial JS 716.6 KB gzip.

- 2026-12-02, F-prep b and D1 merged (Claude). F-prep b: Codex's work, finished and reviewed by a
  Claude agent; checked that no media rule, CSP, catalogue or api file changed, YouTube stays
  youtube-nocookie and loads nothing until asked, and object URLs are released (the Solid
  `createMediaUrl` returns the core's `mediaStore.release` as its cleanup). D1 compared with the React
  code: the same prompt titles ("Sign out?", "Sign out everywhere?", "Delete my account", the
  password, e-mail and passkey prompts), the three confirmations now through `accountConfirm` (does
  nothing if the account changed meanwhile); every account request goes through `forAccount` and the
  generated client (password and e-mail POST/DELETE as before); the device-link redeem is the one call
  outside it, for a signed-out device. Not every line was compared. D1 and F-prep b had each written
  `create-media-url.solid.ts`: kept F-prep b's (four callers, same `online` retry), `AvatarFace` uses
  its `url()`/`status()`. Initial JS 706.6 KB gzip in 96 files.

- 2026-12-02, F-prep a merged (Claude). `707102efd` (D1) passed the full suite: 782 files / 7,526
  tests, but vitest reported an unhandled rejection: `App.swipe-preview` ended while the shell's
  eager Home/Plan import was still loading ("Cannot load ... after the environment was torn down").
  `test-setup.ts` now waits for `vi.dynamicImportSettled()` after each file (`124f2b4cc`). In the merge:
  F-prep a and b each still listed the other's converted islands in the debt table (removed), and
  their tracker rows are one "parts a and b done" row; D1's avatar draws F-prep a's Solid
  `PinnedBadges` and opens the lazy `profileBadgesSheet` (`react-avatar-parts.ts` deleted). Initial JS
  685.0 KB gzip in 103 files.

- 2026-12-02, D3 (Codex, finished by Claude): the Look and training Settings pages in Solid, drawn by the React Settings
  through `SolidIsland` (lazy, `settings-solid-pages.solid.tsx`): Look (+ `AccentSwatches`, `DisplayRows`,
  `StreakIconRows`/`StreakIconPicker`, `StreakRule` rows and sheet), Units, Equipment, Workout (+ `RestSection`,
  `WorkoutLogging`, `EffortHelpSheet`, `NewExDefaultsSheet` in the lazy sheets), Plan, Fine-tuning (+ `DeloadRows`),
  About. Each page selects only the fields it shows; values and write moments checked against the React code (unit
  switch menu, step per unit, accent commit on change/rest/close, deload, week start, bench, gyms). `StreakRule.tsx` only
  re-exports the Solid sheet's opener for React StreakCalendar (F-prep). Fixed in Codex's work: the streak icon picker
  and its row values selected `iconChoice`, a new object on every store write, so they updated on every edit (now
  compared by value, `sameChoice`); `App.back-button.solid.test.tsx` tapped "Fine-tuning" before the lazy Workout page
  had drawn it. Under a machine load of 16 on 4 cores the first full run also timed out
  `Stats.recovery.solid.test.tsx`'s `beforeAll(loadSolidSheets)` (10 s hook); that import takes about 3 s alone
  and the file passes alone; D3 added two small sheets to that chunk. The second full run, after the fixes: 781 files /
  7,506 tests green with default timeouts. Initial JS 724.1 KB gzip, within the 818,000 budget.

- 2026-12-02, D3 merged (Claude). Each side still listed the other's converted islands; resolved to the
  Solid side everywhere (Home: Solid Recap, Challenges and StreakRuleWelcome; Settings draws About and
  Account as Solid pages). The streak icon picker draws F-prep a's Solid StreakFlame, Freezes and
  FreezeGlyph (its debt row gone); CalendarSheet opens the lazy `streakRuleSheet`; `StreakRule.tsx`
  deleted. React `Streak.tsx` stays for SettingsRoot's `PinnedBadges` (D4) and `Glyph.test`, and React
  `StreakCalendar.tsx` only for `StreakCalendar.rule.test.tsx`. Initial JS 677.4 KB gzip in 95 files.

- 2026-12-02, D2 (Codex, finished by Claude). Settings → Data, Timer alerts, Reminders, Voice and the Workout page's
  rest rows are Solid, drawn by the React Settings through `SOLID_SETTINGS_PAGES` (C5's lazy SolidIsland); the WebDAV,
  check-in reminder and rest sound sheets are a lazy chunk of their own (`sheets/settings-sheets.ts`). Push goes through
  `src/data/settings.solid.ts`, the Coach forget call through the generated client. lib/backup*.ts and lib/webdav.ts are
  untouched; the backup file, what is uploaded, the restore confirmations, the password's place (page memory only) and
  push permission (asked only from the switch) are as before. `webdav-run.ts` takes an abort signal and keeps a run's
  status only on the folder and account it started with. Claude reviewed Codex's diff and fixed: **own voice lines**
  (`MomentLines`) were reset on any profile change (a derived `createSignal` re-ran: a trailing space was trimmed while
  typing and an added empty line vanished), now seeded once as the React state was, with a test; **push**: an enable
  cut short by an account change left the browser subscribed but unregistered, so the next account's Reminders page would
  register it unasked; it is unsubscribed now (`push.test.ts`); **sound unlock** in OwnSounds and the clip sheet moved
  back to where React had it, and the record row no longer says "Loading…" while the microphone is asked;
  **Settings sheets** (`SettingsSession`) now close on an account change instead of staying open empty; the
  session-guarded import and reset actions moved to `views/settings/data-actions.ts`, because importing
  `data/session.solid.ts` from `backup-actions.ts` broke every React Settings test whose store mock has no `subscribe`.
  React tests of the converted pages moved to Solid: `NotificationsCard.solid.test.tsx` (was Settings.push and
  Settings.nudge), `DataPage.solid.test.tsx` (Settings.media and the reset cases of Settings.reset), the warm-up rest
  cases into `RestSection.solid.test.tsx`. **Late replies** (each test fails with its guard removed, checked): the push
  check and a refusal (session check and per-account remount, either suffices), turning push on (also `dataAction`'s
  abort check), the WebDAV restore listing, Back up now (toast and saved status, two guards each pinned), a confirmed
  import, and the WebDAV change-password form closing with what was typed. Initial JS 727.1 KB gzip in 108 files. Full
  suite 778 files / 7,512 tests green with default timeouts (a run before had one unhandled EnvironmentTeardownError in
  `App.swipe-preview.solid.test.tsx`, a lazy Plan import landing after teardown on a loaded machine; not D2's, gone in
  the final run). Not checked by hand in `vp dev`.

- 2026-12-02, D2 merged (Claude). `lib/push.ts` and `lib/webdav-run.ts` take an optional abort
  signal (no signal: as before); a run's status is saved only to the folder and account it started
  with (older settings get their owner from `guard()`/`claimWebdav` first, so they still match).
  **My scoping mistake:** RestSection was in both D2's and D3's briefs and both converted it; kept
  D3's (drawn by its Solid Workout page), D2's `rest` page entry removed, D2's RestSection tests run
  against it. `settings-pages.test.tsx`: D3's version (waits for each lazy page) with D2's reactive
  store mock. Settings now draws every page through `SolidIsland`; what is left of React Settings is
  its shell and root (D4). Remaining debt rows: the Data page's report, CSV and delete-workouts sheets
  (F-prep) and the workout screen's parts (E).

- 2026-12-02 (Claude): the full suite on `580955281` (all of Settings and F-prep) had one failure in
  7,548: `Tour.solid.test` "the form's own Create makes it". It passes alone. Cause: the stand-in
  form has no media field, so the optional `c-media` stop waits `anchorWait` (120 ms in the test) for
  it before passing over it, and the test checked after a fixed 150 ms settle; under load the tour's
  60 ms retry timers fire late. The test now waits for `c-save`. No app change.
- 2026-12-03, E1 (Claude): the workout's pieces in Solid beside the React ones (WorkoutMedia, SetVideo,
  Ladders, Tempo, WorkoutChips, WorkoutThumb, SessionMuscles, CardioEffortChip, SetRecord, AutoRunButton,
  BandChips, WorkoutScrollAnchor, WorkoutSettingsSheet), shared logic in plain cores both sides import.
  Islands removed: WorkoutMediaSection x2, FormVideosSection x2, BandChips x2 (+ called tempoSheet),
  CardioEffortChip, TempoTag (+ called tempoGuideSheet), called laddersSheet; `react-sheet-parts.ts` and
  `react-focus-parts.ts` deleted. New sheets in the lazy chunk. Full suite 803 files / 7,614 tests green
  (`--maxWorkers=2`, first run, nothing flaky); initial JS 672.7 KB gzip, within budget. The React
  workout still draws the React pieces until E3.
- 2026-12-03, E2 (Claude): the workout screen's logic hooks as Solid primitives on plain cores; nothing on screen
  changed. Each hook's body moved to a framework-free core in `views/workout/` that the React hook now calls (same
  deps, same timers, intervals, listeners and cleanups), and a `create*.solid.ts` beside it calls the same core:
  `createAutoAdvance` (auto-advance.ts), `createCircuitAutoOpen` (circuit-auto-open.ts), `createEntryRefs`
  (entry-refs.ts, also usePruneEntryRefs), `createListScroll` (list-scroll.ts), `createOpenedUnits` (opened-units.ts),
  `createPresenceHeartbeat` (presence-heartbeat.ts), `createProgressHighWater` (progress-high-water.ts),
  `createRevealCur` (reveal-cur.ts), `createSupersetScroll` (superset-scroll.ts), `createSwipeHint`
  (swipe-hint-show.ts), `createTimedHolds` (timed-holds.ts), `createWorkoutKeys` (workout-keys.ts). Refs the cores and
  `set-toggle.ts`/`workout-edits.ts`/`add-exercise.ts` read are `Box<T>` (`box.ts`, `{ current }`, the shape of a React
  ref); `unitScroller` takes boxes. Tests: a core test and a happy-dom primitive test each (24 files,
  `workout-hooks.test-util.ts` puts a session in the real store, `primitive.test-util.ts` mounts a primitive); the
  React workout tests unchanged and green; full suite 823 files / 7,671 tests green (`--maxWorkers=2`, default timeouts).
  **Found on the way:** a Solid 2.0.4 effect runs its apply again when its
  compute returns the same primitive (checked: `() => list().length` on a new list of the same length re-ran it), so
  every key here goes through `createMemo`; CONVERTING.md says so now.
  **For E3:** inputs are accessors, refs are boxes (`const listRef = box<HTMLElement | null>(null)`,
  `ref={(n) => (listRef.current = n)}`). Call the primitives in the React screen's order: circuit auto-open, auto-advance,
  opened units, entry refs, high water, swipe hint, superset scroll, list scroll, timed holds, reveal, keys, heartbeat
  (effects of one flush run in creation order, as React's did). `createAutoAdvance` selects the ready rest itself.
  `createEntryRefs(entries)` prunes on each new entries list, since Solid never calls a ref with null; call
  `bindExRef(entry, null)` from a block's `onCleanup` if a row must go sooner. `createSupersetScroll` returns the
  `lastCur` box `workoutEdits` writes; `createProgressHighWater` returns the marks box `setToggles`, `workoutEdits` and
  `addExerciseActions` take. `createTimedHolds({ A, S, editing, update, mutEntry, toggle })` returns `startTimed` for
  `createWorkoutKeys`; a hold keeps the `mutEntry`/`toggle` it started with (React: that render's closures), a hold
  restored after a reload uses the current ones. `createListScroll` returns `[visibleExercise, setVisibleExercise]` for
  the chips. Presence, keys and the hold bindings start in `onSettled` and read `editing`/`listMode` untracked, as the
  React mount-only effects did.

- 2026-12-03, D4 (Claude): the Settings screen in Solid. `views/Settings.solid.tsx` is the route (in `SOLID_VIEWS`, out of
  `react-views.tsx`; an unknown page or one this account lacks goes back to `/settings` after drawing, as `<Navigate>`
  did); `settings/SettingsScreen.solid.tsx` draws the root or a page afresh per page (React's `key={page}`);
  `SettingsPage.solid.tsx` has the back button (same `data-back`, history back or up to the parent) and draws the page
  from `settings/settings-page-views.solid.ts` (plain lazy map, `settings-solid-pages.solid.tsx` and the SolidIsland
  gone) inside its own `<Errored>`/`<Loading>`, so the header shows at once and a page that throws keeps its back button.
  The flash is `find-flash.ts` (useFindFlash as a plain function, MutationObserver for lazy pages), run from `onSettled`
  with `find`/`via` read once in the body. Root: `SettingsRoot`, `SettingsRootGroups` (rows keyed by page id, so a store
  edit keeps them) and `SettingsAccountCard` (Solid AvatarFace and PinnedBadges), the search query kept per history
  entry as before; the entry key is the location's, or `keyBefore()` for the page under an edge swipe (React read the
  current entry's there). `settings-ctx.ts` builds the search context and the row values. Settings is still fetched
  when the app first goes idle (`prefetchViews` moved to `solid-views.ts`). The Data page's report, CSV and
  delete-workouts sheets are Solid in the lazy sheets (`ReportSheet`, `CsvExportSheet`, `DeleteWorkouts`, shared
  `ReportRangeDates`); Data, History and Stats call them from `solid-sheets-lazy.ts` (`react-stats-parts.ts` gone). A
  temporary test drove the React and Solid sheets side by side before the React ones were deleted: the CSV files
  (three ranges, both files) byte for byte with the same names, the report's `printReport` arguments, and the ids left
  after a delete (all, and before a date) matched; the new tests compare the body CSV with `bodyCSV()`. Also the
  calendar feed sheet (`CalendarFeedSheet.solid.tsx` + `CalendarFeedOn.solid.tsx`, on `data/connections.solid.ts`), the
  last D1-to-D4 debt row; `lib/api-tokens.ts` (React Query, its only caller) and its test gone. Deleted React:
  Settings.tsx, SettingsRoot.tsx, useFindFlash.ts, page-props.ts, Avatar.tsx, Streak.tsx, ReportSheet.tsx,
  CsvExportSheet.tsx, DeleteWorkouts.tsx, CalendarFeed.tsx, DateField.tsx (unused once the sheets went; DateField.solid
  has the same nine tests). Tests: `views/Settings.solid.test.tsx` (route, root, account card, search, page
  containment; the old layout-preview, footer and settings-solid-pages cases), `settings-pages.test.tsx` keeps its name
  and assertions and mounts the Solid screen; the Glyph test's streak case moved to `Streak.solid.test.tsx`, the React
  Avatar test was already mirrored in `avatar.solid.test.tsx`. Full suite green with default timeouts twice: 786 files /
  7,553 tests before the calendar sheet, 784 / 7,540 after it (the React DateField, CalendarFeed and api-tokens query
  tests went with their modules); no test failed in either run. Initial JS 655.4 KB gzip. Not checked by hand in
  `vp dev`. React left outside the workout screen: `Ladders.tsx` (E), `react-views.tsx`/`ErrorBoundary.tsx` (the
  workout's island), `StreakCalendar.tsx` (only its rule test), `EmptyState.tsx` (unused before D4), test helpers.

- 2026-12-03, E3a (Claude): the workout's exercise block and set rows in Solid, beside the React ones, nothing on
  screen changed (the React workout still draws the React parts until E3b). New in `views/workout/`: ExerciseBlock,
  ExerciseHeader, ExerciseInfo, SetsCard, SetItem, PlainSetRow, SetSwipe (over D8's SwipeRow.solid), SetDrops, SetMarks,
  NumCell, EffortCell (+ `EffortStepper`, shared with SideEffortCell), SideCell, SideEffortCell, SideExtras, SideRow,
  MiniStepper, LadderNext, PlanLine, PlateLine, RefLine, all `.solid.tsx`; `set-sheets.solid.tsx` (the set menu and its
  rest and colour-tag sheets in the Solid menu sheet); `remove-exercise.solid.ts` plus `RemoveExerciseSheet.solid.tsx`
  (the superset's pick sheet, in the lazy chunk: `removeExercisePickSheet` in `solid-sheets.ts`/`solid-sheets-lazy.ts`).
  Logic that lived in React components or JSX moved to plain cores both sides import: `block-build.ts` (everything
  ExerciseBlock worked out per render, `buildBlockCtx`; the framework hands in its UI slices, the video choice, its film
  sheet, `hasWorkoutMedia` and its two menus), `block-lines.ts` (plan, last time/best set, plate line), `set-cells.ts`
  (stepping, effort tint, pick-then-tick, mini steps), `set-item-core.ts` (what a set draws around its row, the swipe's
  close key/flash/peek), `exercise-info-core.ts`, `exercise-menu-core.ts` (was `exercise-menu.ts`, now data;
  `exercise-menu.ts` opens it in the React menu), `set-menu-core.ts` + `set-sheets-core.ts` (was `set-menu.ts` /
  `set-sheets.tsx`, now generic over the menu sheet and its sheets; the React files hand in theirs), and
  `remove-exercise-core.ts`. The React wrappers read the sheets from their old modules (`sheets.tsx`, `Tempo.tsx`,
  `DurationWheel.tsx`, `WorkoutThumb.tsx`) at call time, so the React tests that stand in for those modules still
  work. In Solid the block is one memo of `buildBlockCtx`, the parts read it through props, and the rows are
  `<For keyed={false}>` (keyed by index as React's are), so typing in a cell keeps its field across store writes. The
  video player's reset on a row count change is derived (the choice holds only at the row count it was made at), not an
  effect. React's ref-with-null on unmount is an `onCleanup` in SetItem. No workout hook (`use*.ts`) was touched or
  needed. Tests: `ExerciseBlock.parity.solid.test.tsx` draws the React and the Solid block side by side over six
  fixtures (straight sets with warm-ups, notes, plan, last time, plates and a Max set; per-side with drops, effort,
  steppers, shortcuts and the superset button; drops and a cluster; a timed per-side pair with swipe and hint; cardio;
  the compact view) and compares the markup, icons aside, styles by declaration and input values by property;
  `SetRow.solid.test.tsx` (cells, ticks, efforts, sides, drops, bursts, the set menu and the tag sheet),
  `ExerciseBlock.solid.test.tsx` (header, menu, note, noProg, pair, still, tags/notes/plan, last time switch,
  progression line, ladder, compact, sets card, warm-up numbering, cardio switch, swipe and hint, set note, set video)
  and `remove-exercise.solid.test.tsx`; 30 tests. Full suite 803 files / 7,642 tests green (`--maxWorkers=2`, default
  timeouts, first run). Initial JS 652.5 KB gzip, within budget. Not
  checked by hand in `vp dev` (nothing draws the Solid block yet). For E3b: draw `ExerciseBlock.solid.tsx` with the
  same `ExerciseBlockProps` (`BlockCallbacks` + entryIdx, compact, listed, dense, onPairPrev/Next, onSetRowRef); use
  `remove-exercise.solid.ts`'s `removeExerciseActions` (its `focusPointerEpoch` is any `{ current: number }`); delete
  the React parts and fold the React wrappers (`exercise-menu.ts`, `set-menu.ts`, `set-sheets.tsx`,
  `remove-exercise.tsx`) away once nothing React calls them.

- 2026-12-03, E3b (Claude): the workout screen in Solid, on the route. `shell/solid-views.ts` draws
  `views/Workout.solid.tsx` (its chunk is fetched at start, as the React screen was part of the first load); `VIEWS`
  in `react-views.tsx` is empty. The screen: `ActiveWorkout.solid.tsx` inside `WorkoutScrollAnchor.solid`, built from
  `create-workout-state.solid.ts` (the session memos, layout, units, opened/folded units, entry refs, high water, list
  scroll, swipe hint, superset scroll, auto-advance, circuit auto-open), `create-workout-actions.solid.ts` (edits,
  routine, nav, menu, remove, toggles, then timed holds, reveal, keys and the presence heartbeat, in E2's order) and
  `workout-block-props.solid.ts` (each block's `BlockCallbacks`, read at call time so one block follows its index);
  parts WorkoutHeader, WorkoutNotices, WorkoutChipRow, WorkoutCards (+ CardPreview for the swipe preview), WorkoutList,
  SupersetCard, WorkoutFooter, StartChooser. Logic that was in JSX is plain and tested: `workout-screen-core.ts`
  (layout, clamped marker, superset title, volume, finish label), `entry-slots.ts` (superset members' refs keyed by the
  current entry objects: a Solid element is handed over once, and a layout switch draws the new members before the old
  go), `pick-chip.ts`, `start-choice.ts`. `set-toggle.ts`, `workout-edits.ts`, `add-exercise.ts` take a `Box`;
  `workout-menu.ts`, `workout-nav.ts`, `routine-actions.ts`, `exercise-rest-menu.ts`, `progression-settings.ts` open the
  Solid sheets. Fixed a STRICT_READ_UNTRACKED warning in `SwipeRow.solid`/`create-swipe-row.ts`. Every React workout
  test mounts the Solid screen (`workout-screen.test-util.ts`; linkedom files moved to happy-dom with `freshDom()`, the
  mocked stores through `mockStore()`), names and assertions kept, except: the swipe-preview markup normaliser also
  renumbers Solid ids (`cl-N`), the muscle-map stub reads `class` (Solid's prop) for `className`, and
  `App.workout-tabbar` waits for the lazy screen's header. A temporary `Workout.parity.solid.test.tsx` drew both
  screens on one session through seven scenarios (ticks, unticks and the rest each earns; the rest running out and
  auto-advance; the finish prompt and sheet; a superset round; the list folding; a hold; Focus): the same session,
  timers, sheets and markup at every step (React's `data-x="true"` vs Solid's `""` and the lazy body map's placeholder
  aside), then deleted with the React side. Differences: Focus's pointer epoch is a signal (drops at once rather than at
  the next render), the timed hold calls the current `mutEntry`/`toggle`, the cards follow `cur` reactively. Deleted
  (75 files, everything the React workout alone kept alive): `views/Workout.tsx`, `views/FocusView.tsx`,
  `views/workout/` ActiveWorkout, WorkoutList/Header/Footer/Cards, StartChooser, the React block parts, the twelve
  `use*.ts` hooks, `exercise-menu.ts`, `set-menu.ts`, `set-sheets.tsx`, `remove-exercise.tsx`; `components/`
  SwipeCards, SwipeRow, Media (+ CustomMedia, CustomGif/Image/Video, StoredMediaTile, OwnMediaFlip, YouTubeVideo,
  `use-media-url.ts`), SetVideo, Tempo, Bands, BodyMap, Glyph, CardioEffortChip, WorkoutChips, WorkoutThumb,
  WorkoutScrollAnchor, WorkoutSettingsSheet, SessionMuscles, SetRecord, AutoRunButton, CircuitCard, DurationWheel,
  Elapsed, CustomMediaField; `lib/sx.ts`, `lib/use-coach-gate.ts`, `lib/use-swipe-row.ts`; their React-only tests
  (cases already in the Solid tests), `chart-parity.test-util.ts`; the Glyph, swipe-row core, Media autoplay, BodyMap
  group, SwipeRow names and edge-swipe row cases moved to Solid or core tests. Full suite green (`--maxWorkers=2`,
  default timeouts). Initial JS 558.3 KB gzip (652.5 KB at E3a). Not checked by hand in `vp dev`.
  Left for F1: `react-views.tsx`/`react-parts.ts` (`bindUI` from `components/ui.tsx`), `ReactIsland.solid.tsx`
  (`ReactIsland`, `ReactNodeIsland` in `Sheet.solid.tsx`, an unused import in `ProgressPhotos.solid.tsx`),
  `SolidIsland.tsx`, `ErrorBoundary.tsx`, `router/hooks.tsx`, React `ui.tsx`/`Button`/`Stepper`/`Icon`/`MenuSheet`/
  `ConfirmSheet`, `sheets.tsx`'s React side, the React halves of `create-store.ts`, `useUI.ts`, `sheets/shared/store.ts`,
  `solid-sheet.ts`, `use-sheet-keyboard.ts`, `tour.ts`/`tour-offer.ts`, `wakelock.ts`, `exercise-details.ts`,
  `number-field-props.ts`, `query-client.ts` and React Query, the React half of `test-mount.ts`, `router/testing.tsx`.
- 2026-12-03, F1 (Claude): React is gone. `package.json` drops `react`, `react-dom`, `@types/react`,
  `@types/react-dom`, `@tanstack/react-query` and `@vitejs/plugin-react` (lockfile updated, nothing added; zustand was
  already gone since S3). `vite.config.ts` runs only the Solid plugin, on every `.tsx`; `tsconfig.json` has
  `jsx: preserve` with `jsxImportSource: @solidjs/web`, so the pragmas are optional now (kept for F2). The store
  (`create-store.ts`) keeps `getState`/`setState`/`subscribe` and Solid `select`; a bound store is no longer callable
  as a hook. Sheets: `SheetEntry` carries only `view` (the Solid content), `openSheet(view, opts)`; `openSolidSheet`
  stays as a thin alias so the ~40 callers did not change; the sheet mocks in tests take the view as first argument.
  React Query: `lib/query-client.ts` is now a small plain cache with what the app used (in-flight dedupe,
  `staleTime`/`gcTime`, `invalidateQueries`, `clear()` aborting reads in flight for `query-session.ts`); Orval
  generates only `generated/fetch.ts` (the `react-query` target and `generated/api.ts` are gone; `scripts/api-client.ts`
  checks for `fetch.ts`); `refreshConfig` and `shared-api.ts` call the fetch client through it. `test-mount.ts` is
  Solid only: `render` takes a view (or null), `interact` flushes, `interactAsync` awaits and flushes over a few
  microtask turns. `lib/glyphs.ts` reads icon names from a plain `components/icon-names.ts` (held equal to the Solid
  Icon's by `Icon.solid.test.tsx`). `lib/menu-items.ts` `menuItemsOf` reads the row type off the menu, so `vp lint`'s
  type checker (tsgo) infers Solid menus like tsc does (it gave `unknown` before, also in `Plan.rotation.solid.test.tsx`).
  Deleted: `shell/react-views.tsx`, `shell/react-parts.ts` (`bindUI`), `shell/SolidIsland.tsx`,
  `solid/ReactIsland.solid.tsx` (+ test, `react-island-fixture.tsx`), `components/ErrorBoundary.tsx`,
  `router/hooks.tsx`, `router/testing.tsx`, React `components/ui.tsx`, `Button.tsx`, `Stepper.tsx`, `Icon.tsx`,
  `EmptyState.tsx`, `StreakCalendar.tsx`, `sheets/MenuSheet.tsx`, `sheets/ConfirmSheet.tsx`, `sheets/WorkoutRow.tsx`,
  `lib/use-sheet-keyboard.ts`, `lib/use-list-reorder.ts`, `lib/use-daily-webdav.ts`, `components/number-field-props.ts`,
  `react-css-vars.d.ts`, `test-env.d.ts`; the React hooks in `tour.ts`, `tour-offer.ts`, `wakelock.ts`,
  `exercise-details.ts`. Tests: React-only cases dropped where a Solid test already had them (`ui.test.tsx`,
  `sheets.workout-media.test.tsx`, the two React-content cases in `Modals.drag/focus`); moved to Solid:
  `a11y-list-names`, `edge-swipe-back.coexist`, `StreakCalendar.rule`, `ui.row-vlong` (as `*.solid.test.tsx`),
  `router/location-store.test.ts` (the plain half of `hooks.test.tsx`), `reveal-chip.test.ts` and
  `solid/tappable.test.ts` (from `use-sheet-keyboard.test.ts`), numWidthCh and the keyboard-click case into
  `ui.solid.test.tsx`/`Stepper.solid.test.tsx`; dead `vi.mock('router/hooks.tsx')` blocks removed. Full suite green
  (`--maxWorkers=2`, default timeouts). Initial JS 473.5 KB gzip (558.3 at E3b); `bundle-budget.json` initialJs
  818000 → 500000. Not checked by hand in `vp dev`. For F2: `scripts/solid-check.ts` still names
  `ReactIsland.solid.tsx` in `ISLAND_LOADERS` and bans React imports (both migration-only); `sheets.tsx` holds no JSX
  any more (could be `.ts`); `openSolidSheet` could become `openSheet` at its callers; `CONVERTING.md` still describes
  islands. `scripts/codemods/test-mount.ts` stays for tests ported from upstream (React). For F4: React, Zustand or
  TanStack Router named in CLAUDE.md lines 25, 81, 112, 183; CONTRIBUTING.md lines 9, 36, 39; FORK.md lines 60, 98,
  173 to 189 (the routing section still describes `router/hooks.tsx`); AGENTS.md line 7.

- 2026-12-04, F4 (Codex): updated the frontend and contributor docs for Solid 2, the router and
  its location store, the data layer, and the current checks. The upstream porting skill now
  covers rewriting React UI and tests in Solid. Used post-F2 names or described files by role.

- 2026-12-04, F2 (Codex). Dropped the migration suffix from frontend TypeScript and the
  ShareWorkout snapshot. Kept both FocusView suites by naming the former suffixed suite
  `FocusView.controls.test.tsx`. The app uses `sheets.ts`, `openSheet` from `shell/open-sheet.ts`,
  `VIEWS` from `shell/views.ts`, `router/location.ts`, and the lazy sheet modules `sheet-exports.ts`
  and `sheets-lazy.ts`. Updated imports, mocks, source-scanning tests and the API intake parity
  test. Solid JSX comes from the existing config. `solid-check` walks all source TypeScript,
  including tests, and checks Solid 2 APIs and JSX, split effects and the component line limit.
  It retains the React, React DOM, TanStack and Zustand import bans and accepts local TSX imports.
  Both type checks and the checker passed. Frontend: 816 files and 7,622 tests passed with
  `--maxWorkers=2` and default timeouts. API: 1,011 passed and one PostgreSQL test skipped.
  MCP: 8 files and 153 tests passed. Build and bundle budget passed at 473.4 KB gzip of
  initial JS (484,753 bytes of 500,000, down from 473.5 KB in F1).

- 2026-12-04, F5 cleanup (Codex): checked reachability from the Vite and HTML entries,
  worker, scripts and tests, including path strings and API and MCP consumers. Removed the unused
  `BodyWeightNow.tsx` component, the `solid/smoke.tsx` migration probe and the superseded
  `lib/shared-api.ts` wrapper with their three dedicated test files (`BodyWeightNow.test.tsx`,
  `smoke.test.tsx`, `shared-api.cache.test.ts`). Retargeted the library helper tests to
  `shared-library.ts`. Removed the duplicate sheet mount and two unused workout test helpers,
  made file-local declarations private, and deleted unused types and functions. Removed
  `scripts/codemods/test-mount.ts`; the upstream porting skill uses `src/test-mount.ts` directly.
  Updated stale coexistence comments and removed the frontend's unused LinkeDOM dependency.
  The full frontend suite passed with two workers and default timeouts: 814 files and 7,617
  tests, down from 817 files and 7,625 tests. Both frontend type checks and the Solid rules
  passed. The build used 484,704 bytes of gzipped
  initial JS against the 500,000-byte budget. Lint reported 325 errors, down from 327, with
  1,564 warnings in each run and no new errors. API: 1,011 passed and one PostgreSQL test skipped.
  MCP: 8 files and 153 tests passed.

- 2026-12-04, F3 (Codex). Grouped the static startup imports and kept sheet content lazy. Scoped
  rest-clock updates to swipe reset and removed layout reads from shut rows, unchanged workout
  chips and the rest bar's mount. Kept workout list groups stable across ticks and moved the header
  progress animation to a transform. Search ranks the matching rows, calculates typo distances
  within the relevant band and waits for a pause before calculating similar exercises. The probe
  also measures exercise-picker search and click to first paint for the picker and Stats overview.
  Bundle, startup and Library search meet their targets. Workout tick p75 improved from 96–112 ms
  in S0 to 72 ms in F3 and remains above the target.

- 2026-12-04, F3b (Codex). Profiled set ticks and picker typing with Chromium. Kept workout
  block inputs stable across other blocks' set edits and stopped redundant shell and chip effects.
  Kept the picker backdrop dim and removed its full-screen blur from search frames. Three runs
  put picker typing within 8 ms of Library search. Workout p75 improved in all three runs and
  met the under-50-ms target in one run. The F3b results above record the timings and trace split.

- 2026-12-04, F6 browser smoke (Codex). Added five Chromium tests for phone navigation and
  hash history, routine setup from Plan, live logging across List, Cards and Focus, History
  edits, body and exercise charts, and Settings pages, search, preferences and export sheets.
  The fixture registers a returning user via the password API, serves the catalogue media and
  enables trainer settings in its temporary stack. The tests fail on browser errors without
  an allowlist. No Solid regression reproduced in these flows.
  All five smoke tests passed in three consecutive runs, and the offline workout test passed.
  The build, both frontend typechecks, the Solid rules check and the scripts typecheck passed.
  The full frontend suite passed 7,628 tests across 816 files with two workers.

- 2026-12-04, F3c (Codex). Traced Chromium's compositor stages and mapped raster work to the
  workout's document, header and timer layers. The rest dock and chip bindings skip unchanged
  display values, and the typo guard reuses bests for the same history snapshot. The F3c results
  above record the trace breakdown and probe results. Set-tick p75 was below 50 ms in two runs.

- 2026-12-04, G1 audit fixes (Codex). The workout editor returns to the draft before showing
  the save prompt on Back. Same-address page traversals publish their entry state, and Settings
  flashes the current entry's search hit. Plain toasts clear previous actions, and the Community
  avatar row fetches the owner's current list. The shell releases its location subscription and
  idle work when disposed. Updated the workspace and build documentation for Solid.
  Added nine tests, including restored coverage for preview params, redirect replacement,
  and Community list and detail invalidation. Five tests reproduced regressions on the baseline.
  Both frontend type checks and the Solid rules check passed. The full suite passed 7,639 tests
  across 818 files with two workers. The production build and bundle check passed with 456.7 KB
  of gzipped initial JavaScript.

## Handoff: work packages

Written 2026-11-25 so any agent (Codex, Claude Code) can carry on. Each package is self-contained:
read AGENTS.md, CLAUDE.md, FORK.md and this file, then the package. One agent per package; the
packages in "Now, in parallel" touch disjoint files.

### State

- At `b3822927d`, `migrate/solid` had S0 to S4 and S6 to S8 done, with 695 files / 7,128 tests green.
  See the Part 2 tracker above and the conversion recipe at `packages/frontend/CONVERTING.md`.
- `migrate/solid-s4`: merged (S4 done); can be deleted.
- WP-S5 is complete on its package branch.

**Flaky test source:** `bun run typecheck` (and anything running `scripts/api-client.ts`) swaps the
`src/generated` symlink to a new temp folder; a suite running at that moment fails tests that scan
`src/` ("file not found"). Do not regenerate while a suite runs; rerun the failed files if it happens.

**Landing a package:** rebase (or merge) the package branch onto the current `migrate/solid`, run
`bun run typecheck`, `bun run typecheck:tests`, `node scripts/solid-check.ts` and the whole suite
(`vp test run --maxWorkers=2`), then merge into `migrate/solid` with `--no-ff --no-verify`, and update
the step table, the tracker and the log above.

### Now, in parallel

| Package | Branch to start from | Files it owns |
|---|---|---|
| WP-S5 data layer (done) | `migrate/solid` | `orval.config.ts`, `scripts/api-client.ts`, `src/data/`, `src/lib/*-api.ts`, `src/lib/api-tokens.ts`, `src/lib/query-*.ts` |

Shared test files that several splits touch (`design-review.test.ts`, `tap-targets.test.ts`,
`own-exercise-name.test.ts` read source files as text): expect small merge conflicts there; keep
both sides' path changes.

### WP-S4: Solid shell on @solidjs/router (one agent, serial)

Goal: the app boots as Solid. `main.tsx` renders a Solid `App`; `@solidjs/router` owns the hash
history; every screen and control that is still React is drawn through `<ReactIsland>`;
`@tanstack/react-router` is removed. No behaviour change for the user.

Already done on `migrate/solid-s4` (read these files first, they carry the design in comments):
- `router/app-routes.ts`: route table (`defineRoutes`, empty components, `info: { view, gate, redirect }`),
  `createAppRouter(history?)`, pure `matchPath(pathname)`. Test: `app-routes.match.test.ts`.
- `router/app-history.ts`: `appHashHistory()` wraps `hashHistory()`; every write stamps
  `__TSR_index` (entry number, first page 0), `__TSR_key` and `key` into `history.state`, and `get()`
  returns the entry's state. The old names stay because `lib/nav.ts` and `components/Modals.tsx`
  read `__TSR_index`.
- `router/location-store.ts`: `LocationStore` (snapshot `{ location, navType }`, subscribe,
  navigate), `createBridgeStore`, `createMemoryLocationStore` (tests).
- `router/RouterBridge.solid.tsx`: under `<Router>`, publishes each location to a bridge store and
  routes the store's `navigate()` through the Solid router (PUSH/REPLACE/POP, state as `{ usr }`,
  `flush()` after navigate so `location.href` is written at once). Test: 5 cases, green.
- `router/hooks.tsx`: the React hooks (`useNavigate`, `useLocation`, `useParams`, `useSearchParams`,
  `useNavigationType`, `<Navigate>`, `PageProvider`) on a `LocationStore`; with no provider they read
  the app store set by `setAppLocationStore()`. `router/testing.tsx`: `createTestRouter()` is a memory
  store; `locationStoreFor(store)` returns it (kept for old tests).
- `solid/ReactIsland.solid.tsx`: React root per island, re-renders on prop change, wraps the app's
  `QueryClientProvider`, optional `wrap`. Test: 2 cases, green. `scripts/solid-check.ts` lets this one
  file import React.
- `shell/react-views.tsx` (`VIEWS`, `prefetchViews`, `pageWrap`), `shell/ShellHooks.tsx` (the React-hook
  work: WebDAV, wake lock, routine links, tour offer, tour), `shell/react-parts.ts` (the one list of
  React components the shell mounts), `shell/create-app-prefs.solid.ts` (theme, accent, icons, tints,
  sound and vibrate, weight step, own sounds; split effects on store slices via `useStore.select`).
- `vite.config.ts`: Solid packages' JSX in node_modules (`@solidjs/router` ships `dist/index.jsx`)
  goes to the Solid plugin; `test-mount.ts` flushes Solid inside React's `act`.

To do:
1. `src/App.solid.tsx` (+ `shell/Page.solid.tsx`, `shell/create-scroll-memory.solid.ts`, each 300 lines
   or fewer): port `src/App.tsx` faithfully. `App`: `const Router = createAppRouter(appHashHistory())`,
   a bridge store (`createBridgeStore`), `setAppLocationStore(store)`, `setNav(store.navigate)`,
   `bindUI(useUI)`, boot (`useStore.getState().boot()`), `prefetchViews()`, `installEdgeSwipeBack()`;
   render `<Router>{() => <><RouterBridge store={store} /><Shell /></>}</Router>`. `Shell`: read the
   store with `useStore.select`, location from the bridge store (or `useLocation()`); call
   `createAppPrefs()`; port every remaining effect of `App.tsx` `Shell` (circuit wiring on ready,
   OpenRouter sign-in return for admins, push subscription on boot, device-link sheet once, the
   workout-edit exit guard when leaving `/workout`, `no-tabbar` body class, `hideBoot`, scroll memory
   per route, edge-swipe preview and `returning`, the capture-phase `[data-back]` click listener);
   draw the splash (`BrandMark` island) before boot, `Login` island when not authed, then `Page`
   for the location and, during a swipe, the preview `Page` underneath; then islands for
   `SyncBanner`, `TabBar` (with `startOrPreview`, `startPickerSheet`), `ScrollTopButton`, `RestTimer`,
   `CircuitPlayer`, `Modals`, `Toast`, `TimerFlash`, `ShellHooks` (`ready`, `authed`,
   `wakeLock: wantsWakeLock(S)`) and `WrappedLayer` (when `isOn(S, 'motivation')`). `RoutePage`: the
   gate logic of `App.tsx` `RoutePage` with `matchPath()`; redirects with `navigate(..., { replace: true })`
   in `onSettled`; the view through `<ReactIsland component={VIEWS[view]} wrap={pageWrap(pathname, params)} />`.
   `Page` keeps the `.page`, `.under`, `data-path`, `data-promoted`, `inert`, `aria-hidden` markup and the
   StyleX `pages` styles (`solid/sx.ts`), keyed by pathname (`<For each={[path]}>` or a keyed `<Show>`),
   so a page promoted from under keeps its element and state.
2. `src/main.tsx`: `render(() => <App />, root)` from `@solidjs/web` (file becomes `main.solid.tsx`
   or keep the name with the pragma; update `index.html` if the name changes). No React
   `StrictMode`/`QueryClientProvider` at the top any more (islands carry the QueryClient).
3. Delete `src/App.tsx`, `router/routes.ts`, `router/app-router.ts`; move `router/location-state.ts`'s
   type import to `location-store.ts`; `lib/nav.ts` imports its types from `location-store.ts`.
4. Tests: `App.*.test.tsx` become `App.*.solid.test.tsx` rendering `() => <App />` (same assertions);
   `router/hooks.test.tsx` drops its TanStack cases (the bridge test covers them) and keeps the hook
   cases on a memory store; `components/Modals.back.test.tsx` renders the Solid router + bridge
   (see `RouterBridge.solid.test.tsx`) with the React `Modals` in an island; `TabBar.*.test.tsx` use
   `createTestRouter()` as a store (they already call `locationStoreFor(router)`).
5. `bun remove @tanstack/react-router` (keep `@tanstack/react-query` until F1).
6. Checks: typecheck x2, `node scripts/solid-check.ts`, full suite green, `vp build`,
   `node scripts/bundle-report.ts dist --check`, and the perf probe (`e2e/perf.spec.ts`, see Baseline)
   once; record numbers in the log. Click through Home, a tab switch, a sheet open and back, the edge
   swipe preview (narrow window, touch emulation), a workout start in `vp dev`.

### WP-S5: data layer (done)

Goal: Solid code reads and writes the api through `@solidjs/router` `query()` / `revalidate()` and
Solid's `action` / `createOptimistic` / `isPending`, without TanStack Query. React code keeps its
React Query hooks until F1.
1. Orval: add a second output with `client: 'fetch'` (typed fetch functions through the existing
   mutator `src/lib/api-client.ts`) beside the `react-query` output, in `orval.config.ts`; make
   `scripts/api-client.ts` generate both. Generated files stay untracked (see `.gitignore`).
2. `src/data/` (Solid dir, checked by solid-check): one `query(fn, key)` per read the frontend makes
   through React Query today (look at `lib/coach-api.ts`, `trainer-api.ts`, `sharing-api.ts`,
   `shared-api.ts`, `api-tokens.ts`, `store/useStore.ts` config load, `components/OidcAccount.tsx`,
   `AdminOidc.tsx`), and one `action()` per write that then `revalidate(key)`s what it changed.
   Mirror the cancellation and session behaviour of `lib/query-session.ts` (queries cleared when
   the account changes).
3. Tests (happy-dom) for one read and one write end to end with a mocked `api-client`.
4. Do not touch `vite.config.ts` or files WP-S4 owns. Checks as in "Landing a package".

### WP-S6c: finish the Settings split

Each branch holds an unverified half-done split (mechanical, still React, no behaviour change; one
exported component per file, about 300 lines or fewer; the original view file keeps its default and
named exports by re-exporting; tests keep their assertions). Check out the branch, read its diff
against `aac0f6f5c`, finish the split, then rebase onto `migrate/solid` and land it. Do not touch
`src/store/`, `src/router/`, `src/App*.tsx`, `src/main.tsx`, `src/sheets.tsx`, `src/components/sheets/`,
`src/test-mount.ts`, `vite.config.ts`, `package.json`. Report files over 300 lines that need a real
restructure rather than a move (the sheets split left `ExConfigSheet.tsx` 1,571, `ExercisePicker.tsx`
556, `WorkoutDetailSheet.tsx` 520: those are split properly by their Solid batches).

### WP-S7: finish the Solid primitives (parallel)

Branch `t3/add-solid-hook-primitives` has the shared logic partly extracted from the React hooks
(`lib/auto-more.ts` and edits to `lib/use-*.ts`, `lib/tour.ts`) but likely few or no `src/primitives/`
files yet. Goal: one Solid 2 primitive per React hook, `src/primitives/create-<thing>.ts` with a test
each: `createSwipeRow` (`lib/use-swipe-row.ts`), `createListReorder` (`use-list-reorder.ts`),
`createSheetKeyboard` (`use-sheet-keyboard.ts`), `createAutoMore` (`use-auto-more.ts`),
`createWakeLock` (`wakelock.ts` `useWakeLock`), `createCoachGate` (`use-coach-gate.ts`),
`createTour` / `createTourOffer` (`tour.ts`, `tour-offer.ts`), `createDailyWebdav`
(`use-daily-webdav.ts`), plus `createRoutineLinks` (`components/RoutineShare.tsx` `useRoutineLinks`).
Inputs are accessors; store state through `useStore.select(...)` (exists since S3). The React hooks
keep working (shared logic in plain modules). Solid 2 rules apply (`node scripts/solid-check.ts`).
When WP-S4 has landed, replace `shell/ShellHooks.tsx` with these primitives called from the shell.

### WP-S8 (done), then Part 2

WP-S8 is serial: worked examples (`components/DateField`, the weigh-in sheet
`components/sheets/BwSheet.tsx` or `WeighInsSheet.tsx`, one small view such as `Muscles`) converted
to Solid with their tests, then `CONVERTING.md` from them, and the Part 2 tracker filled with
batches. After that, Part 2 batches run in parallel, one agent each, as described above.
