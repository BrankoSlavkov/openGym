# Porting a React component to Solid 2

Use this guide when porting an upstream UI change. The frontend uses Solid 2 throughout.

## 1. Files and registries

- Use `.tsx` for JSX and `.ts` for other TypeScript. The frontend config sets
  `jsxImportSource: @solidjs/web` and Vite compiles TSX with the Solid plugin.
- Draw components directly in JSX. Keep shared rules in plain TypeScript modules such as
  `lib/swipe-row-core.ts` so they can be used and tested independently.
- Register a **screen** in `shell/views.ts` with `lazy(() => import(...))`. The screen gets
  `{ pathname, params }` as props, including when it is drawn as an edge-swipe preview.
  `RoutePage` wraps it in `<Errored>` with `ScreenFailed` and in `<Loading>`.
- Give a **sheet** an opening function such as `glyphPicker(current, onPick)`. Open it with
  `openSheet((close) => ...)` from `shell/open-sheet.ts`. The host in `components/Modals.tsx`
  draws the callback's JSX. The `src/sheets.ts` entry module re-exports common openers. Sheets
  in `components/sheets/sheet-exports.ts` load on first use through `sheets-lazy.ts`. Their tests
  can await `loadSheets()` in `beforeAll`.
- Get icons from `components/Icon.tsx`. Add new Lucide names to `components/icon-lucide.ts`.
  Use `menuSheet` and `confirmSheet` from `components/sheets/MenuSheet.tsx` and
  `components/sheets/ConfirmSheet.tsx`. Show a toast with `useUI.getState().toast(msg, { action, onAction })`.
- Get controls such as `NumberField`, `Switch`, `Row` and `Button` from `components/ui.ts`. The
  controls accept `class` and CSS size strings. Alias the control or Solid's flow component
  when a file needs both kinds of `Switch`.

## 2. Translate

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
| `useLocation()`, `useSearchParams()` | `useAppLocation()`, `useSearchParam(name)` (`router/location.ts`) |
| `memo(Component)` | nothing: a Solid component runs once |

**Reactivity and DOM details**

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

## 3. Test

- Put component tests in `X.test.tsx` with `// @vitest-environment happy-dom` above the imports.
  Mount with `mountRoot(host).render(() => <X />)` and drive interactions with `interact()` or
  `interactAsync()` from `test-mount.ts`.
- A screen that reads the location: `setAppLocationStore(createMemoryLocationStore([...]))` and
  `setNav(store.navigate)` (see `views/Muscles.test.tsx`).
- A sheet: open it with its function, then draw the top sheet entry's `view`: `mountTopSheet(mounted)` in
  `components/sheets/top-sheet.test-util.ts` (with `typeInto`, `buttonIn`, `unmountAll`).
- Read the DOM, not component props. Flows that cross the picker, the config sheet and a confirm: use
  the helpers in `views/sheet-flow.test-util.ts`.
- Libraries that animate (Sonner) need real time: `await interactAsync(() => new Promise((r) => setTimeout(r, 450)))`.

## 4. Checks

`bun run typecheck` and `bun run typecheck:tests` 0 errors; `vp lint` on the touched files clean;
`node scripts/solid-check.ts` clean; the batch's tests and the whole suite (`vp test run --maxWorkers=2`)
green; `vp build` and `node scripts/bundle-report.ts dist --check` within budget; the screen checked
by hand in `vp dev`; the batch's line in migration-plan.md's tracker updated.
