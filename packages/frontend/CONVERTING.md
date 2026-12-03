# Converting a React component to Solid 2

The recipe every Part 2 batch follows (migration-plan.md). The worked examples from S8 are the
reference: copy their shape.

| Kind | Example | What it shows |
|---|---|---|
| Shared leaf (many React callers) | `components/Icon.solid.tsx`, `components/Button.solid.tsx` | a Solid version beside the React one, same classes and props |
| Shell part (was an island) | `components/Toast.solid.tsx` | store slices with `.select`, a library (Sonner), the island removed |
| Screen | `views/Muscles.solid.tsx` | `SOLID_VIEWS`, location and `nav()`, a React child in an island |
| Sheet | `components/sheets/GlyphPicker.solid.tsx`, `sheets/MenuSheet.solid.tsx` | `openSolidSheet()` into the Solid sheet host (`Modals.solid.tsx`) |
| Error fallback | `shell/ScreenFailed.solid.tsx` | StyleX through `solid/sx.ts` |

## 1. Pick the order: top down

Islands go one way cheaply: a Solid parent draws a React child with `<ReactIsland>`. The other way
exists only for sheets (`openSolidSheet`; the sheet host is Solid, so a Solid sheet is drawn directly). So:

- Convert a **screen or sheet**, and draw the React components it still uses through `<ReactIsland>`.
- Convert a **shared leaf** (used by React and Solid code) by writing `X.solid.tsx` beside `X.tsx`.
  Both stay until the last React caller is gone; then delete `X.tsx`. Shared logic goes in a plain
  module both import (see `lib/swipe-row-core.ts`), never copied.
- A component only one React file uses: convert it with that file.

## 2. Files and registries

- A Solid file is `*.solid.tsx` (or `*.solid.ts`) and starts with `/** @jsxImportSource @solidjs/web */`.
  Its test is `*.solid.test.tsx` with `// @vitest-environment happy-dom`.
- A Solid file may not import a React `.tsx` module (`node scripts/solid-check.ts` refuses it). React
  components and React modules that Solid code still needs are re-exported from
  **`shell/react-parts.ts`**, and drawn with `<ReactIsland component={X} props={{ ... }} />`. That file
  is the list of what is left; remove a line when you convert its component.
  Solid **sheets** never import `shell/react-parts.ts` (B1): it loads Home, Plan and Workout eagerly,
  which import `sheets.tsx` back. Their own list, `components/sheets/shared/react-sheet-parts.ts`, was
  emptied and deleted in E1; a sheet that needs a React part again recreates it.
- A converted **screen**: add it to `shell/solid-views.ts` (`lazy(() => import(...))`), remove it from
  `shell/react-views.tsx`, delete the React file. It gets `{ pathname, params }` as props (the edge
  swipe's preview page has its own). `RoutePage` wraps it in `<Errored>` (`ScreenFailed`) and `<Loading>`.
- A converted **sheet**: keep the opening function's name and signature (`glyphPicker(current, onPick)`),
  open it with `openSolidSheet((close) => ...)` from `shell/solid-sheet.ts`, and point the re-export
  in `sheets.tsx` at the `.solid.tsx` file. Sheets that `sheets.tsx` would otherwise pull into the first load
  (Lucide comes with `Icon.solid`) go in the lazy chunk `components/sheets/solid-sheets.ts` with an opener in
  `solid-sheets-lazy.ts`; their tests call `loadSolidSheets()` in `beforeAll` (B1).
- Icons: `<Icon name="..." />` from `components/Icon.solid.tsx` (Lucide, `@lucide/solid`, under the
  app's names; `components/icon-lucide.solid.ts`). A new icon: add its Lucide name to that map.
- Menus and confirms from Solid code: `menuSheet` / `confirmSheet` from `sheets/MenuSheet.solid.tsx`
  and `sheets/ConfirmSheet.solid.tsx` (labels are Solid elements; the React ones stay for React callers).
- Toasts: `useUI.getState().toast(msg, { action, onAction })` as before; Sonner shows it.
- Controls: `components/ui.solid.ts` (A1) has the Solid side of `ui.tsx`, the same names and classes:
  `NumberField`, `TextField`, `TextArea`, `SearchField`, `Switch`, `Segmented`, `Slider`, `Check`,
  `Section`, `Row`, `SelectRow`, `openSelectSheet`, `MenuButton`, `MultiSelectRow`, `Stepper`, `Button`.
  Props: `class` for `className` (`wrapClass`/`labelClass`/`numClass` on the Stepper), sizes as CSS
  strings. Also `EmptyState.solid.tsx` and `Glyph.solid.tsx` (`EmojiText`). Logic both sides need is
  in `components/ui-core.ts`. Solid's own `<Switch>` must then be imported under another name.

## 3. Translate

| React | Solid 2 |
|---|---|
| `useQuery` / `useMutation` | `query()` / `action()` from `src/data/` |
| `useStore((s) => s.S.x)` | `const x = useStore.select((s) => s.S.x)`, read `x()` in JSX, memos, effect computes |
| `useStore.getState()` in a handler | the same (handlers are not tracked) |
| `useState(v)` | `createSignal(v)`; from a prop: `createSignal(() => props.v)` |
| `useMemo` | `createMemo` (it compares, so it is also how an effect skips unchanged values) |
| `useEffect(fn, deps)` | `createEffect(key, (key) => { ...; return cleanup })`, the key a signal or a `createMemo` (an effect does not compare its key, see below) |
| `useEffect(fn, [])` / `useLayoutEffect(fn, [])` | `onSettled(() => { ...; return cleanup })` |
| `useRef` (an element) | `let el; <div ref={(n) => (el = n)} />`, used in `onSettled` |
| `items.map(... key=)` | `<For each={items()}>{(item) => ...}</For>` (keyed by identity) |
| `key={x}` to remount | `<For each={[x()]}>{() => ...}</For>` or `<Show when={x()} keyed>` |
| `cond && <X />`, early `return` | `<Show when={cond()}>`, `<Switch>/<Match>` |
| `className="a b"`, `cn(...)` | `class="a b"`, `class={{ on: on() }}`, `class={['a', b()]}` |
| `style={{ marginBottom: 14 }}` | `style={{ 'margin-bottom': '14px' }}` (units are strings) |
| `{...stylex.props(s.x)}` | `{...sx(null, s.x)}` or `{...sx('legacy', s.x)}` (`solid/sx.ts`) |
| `onChange` on an input | `onInput` (Solid's `onChange` fires on blur) |
| `onClick={cond ? a : b}` | one handler that checks `cond()` inside (handlers bind once) |
| destructured props | `props.x`; `omit(props, 'a', 'b')` for the rest; `merge(defaults, props)` |
| `useNavigate()` / `navigate(to)` | `nav(to, opts)` from `lib/nav.ts` (goes through the router bridge) |
| `useLocation()`, `useSearchParams()` | `useAppLocation()`, `useSearchParam(name)` (`router/solid-location.solid.ts`) |
| `memo(Component)` | nothing: a Solid component runs once |

**The mistakes the S4/S8/A1 work actually hit:**

- An effect whose compute returns an object (`() => ({ a: a(), b: b() })`) runs on every change of
  anything it reads, because a new object is a new value. Make the key a memo of a primitive (next point).
- An effect does not compare its key: `createEffect(() => list().length, apply)` runs `apply` again for a new list of
  the same length (Solid 2.0.4, found in E2). When `apply` must run only on a real change, the key is a memo:
  `createEffect(createMemo(() => list().length), apply)`. A plain signal as the key compares on write already.
- `onCleanup` inside `onSettled` throws (`CLEANUP_IN_FORBIDDEN_SCOPE`): return the cleanup from
  `onSettled` instead. `onCleanup` in the component body is fine.
- Boolean ARIA attributes take strings: `aria-checked={on() ? 'true' : 'false'}`; attribute names
  are the HTML ones (`tabindex`, `inputmode`).
- A deliberate one-time read in a component body (initial state, a creation-time value) must go in
  `untrack(() => ...)`, or Solid warns `STRICT_READ_UNTRACKED` in dev and tests.

## 4. Test

- Move the component's test to `X.solid.test.tsx`: same assertions, drawn with
  `mountRoot(host).render(() => <X />)` and driven with `interact()` / `interactAsync()` (`test-mount.ts`).
- A screen that reads the location: `setAppLocationStore(createMemoryLocationStore([...]))` and
  `setNav(store.navigate)` (see `views/Muscles.solid.test.tsx`).
- A sheet: open it with its function, then draw the top sheet entry's `view`: `mountTopSheet(mounted)` in
  `components/sheets/top-sheet.test-util.ts` (with `typeInto`, `buttonIn`, `unmountAll`).
- Read the DOM, not component props. Flows that cross the picker, the config sheet and a confirm: the
  helpers in `views/sheet-flow.test-util.ts` (B6; `sheetProps` is gone).
- Libraries that animate (Sonner) need real time: `await interactAsync(() => new Promise((r) => setTimeout(r, 450)))`.

## 5. Done when

`bun run typecheck` and `bun run typecheck:tests` 0 errors; `vp lint` on the touched files clean;
`node scripts/solid-check.ts` clean; the batch's tests and the whole suite (`vp test run --maxWorkers=2`)
green; `vp build` and `node scripts/bundle-report.ts dist --check` within budget; the screen checked
by hand in `vp dev`; the batch's line in migration-plan.md's tracker updated.
