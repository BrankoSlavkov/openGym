# This fork

RepLedger is a personal, web-only, English-only build of [openGym](https://github.com/DuarteSantos8/openGym),
used in a browser on a laptop and a phone. It follows upstream: new features are merged in from
time to time, and our own changes are developed on top.

## Remotes

| Remote | Repository | Use |
|---|---|---|
| `origin` | github.com/BrankoSlavkov/openGym | This fork. Push here. |
| `upstream` | github.com/DuarteSantos8/openGym | Read-only source of new features. Push is disabled. |

## What is removed

The full list is [.fork/removed-paths](.fork/removed-paths). In short:

- the Android, iPhone, Apple Watch, Wear OS, Garmin and Zepp OS apps and their build scripts
- the Zepp OS server relay (`/api/watch/*`) and its settings page
- every translation: the 25 locale packs (`packages/frontend/src/locales`) and their checks, the `t()` /
  `tn()` helpers (`lib/i18n.ts`, `lib/i18n-core.ts`), the language setting, the exercise names,
  steps and descriptions in other languages (`catalogue/i18n`, `packages/frontend/src/exercise-names`,
  `instr/` and `exercise-desc/` other than `en`), the right-to-left support (`lib/bidi.ts`), the
  api's translated pushes and `DEFAULT_LANG`
- the website, `docs/`, Helm, Kubernetes, Nix, Cloudflare and upstream's GitHub workflows
- the Capacitor packages and every trace of the phone and watch apps in the shared code: the
  `MOBILE` branches, phone pairing (`/api/pair/*`, bearer sessions, `mcp/scripts/pair.mjs`: MCP
  uses scoped `ogt_` tokens only), the api's CORS for the app's own origin, `GET
  /api/nudge-check`, the phone's own Coach (`coachLocal`, `phoneMayCall`), the health store
  (Apple Health / Health Connect sync, vitals, the `watch` module, `S.wrapped.phone`), widgets,
  Live Activities, NFC, app icons, the native alarm and buzz, the native keyboard inset
  (`--native-kb`), Android back, the "openGym Offline" build (`lib/build-caps.ts`), the network
  log, auto-ending forgotten workouts, the APK update row, the phone's December notification
  (`lib/wrapped-notify`, `S.wrapped.phone`), heart rate from a watch (`lib/heart-rate`, the share
  card's heart-rate line) and upstream's `.gitlab-ci.yml` and `.gitlab/` templates
- the gym reminder (map, place search and auto-switch; phone-only)
- QR codes: drawing them (lean-qr: passkey device link, trainer codes, the connector address)
  and scanning them (jsQR, the camera sheet, Plan > Scan a QR code). Codes and links remain.
  This one edits upstream files (Passkeys, TrainerSheets, Assistants, Plan, the CSS), so a sync
  that touches those lines conflicts: keep the QR out.

- outside data: the owner logs everything by hand, so nothing brings data in from elsewhere.
  Imports from other apps (Strong, Hevy incl. its API, FitNotes, Liftosaur and others, the Apple
  Health export, the body CSV: `lib/import-*.ts`, the import sheets, `hevy-id-map`,
  `scripts/build-hevy-id-map.mjs`), the integrations (`packages/api/integrations/`: Strava, the outbound
  webhook and their outbox; the `INTEGRATIONS` env var; Settings → Integrations, now Settings →
  Connections with the calendar feed, API tokens and MCP), the sister-app nutrition link
  (openNutrition: `lib/sister-nutrition.ts`, `components/SisterApps.tsx`, `packages/api/sources/nutrition.ts`,
  the trainers' "nutrition" category) and health-store sources on activities and weigh-ins (an old
  `src` is read as a manual entry). The name matcher the MCP's `log_workout` needs moved to
  `lib/exercise-match.ts`; the calendar feed to `packages/api/calendar-feed.ts` and its sealing to
  `packages/api/sealed.ts`.

Kept: the `api` and `web` containers, the optional `mcp` container, the AI Coach, the calendar feed,
API tokens, the app's own backups and exports (JSON, CSV, PDF, .fit), WebDAV backup, sharing a
routine or plan by link or file, and the exercise catalogue.

## How it follows upstream: porting, not merging

The fork is being restructured (Bun + Vite+, TanStack Router, TypeScript; see "Migration" below),
so upstream's commits no longer merge. They are **ported**: each upstream commit since the last
port is read, understood and re-implemented in our code.

- `.fork/upstream-base` is the last upstream commit we ported up to.
- `node scripts/upstream-changes.ts` lists `base..upstream/main`, commit by commit, and says where
  every changed file lives here (same path, moved, removed, new, missing).
- `.fork/path-map` records files that moved beyond the `.js -> .ts(x)` rename.
- `.fork/removed-paths` lists what the fork deleted; changes there are skipped.
- The full procedure is the `port-upstream` skill (`.claude/skills/port-upstream/SKILL.md`):
  ask Claude Code to "port the latest upstream changes".

Conventions that keep ports small:

- **Mobile apps are removed, code and tests.** Keep everything browser-only. Do not port native
  onboarding, pairing, bearer sessions, Capacitor bridges, phone storage, native alerts, widgets,
  watch or health-store code, or tests for any of it; an upstream change to a shared file that
  only serves a phone (an `if (MOBILE)` branch, a phone-only Settings row) is skipped. The web
  app on a phone's browser, PWA installation, Web Push and browser device APIs remain supported.
- **English only, no `t()`.** Text is written as plain strings: `t('Save')` is ported as
  `'Save'` (or `Save` as JSX text), `t('{0} sets', n)` as `` `${n} sets` ``, and
  `tn('{0} set', '{0} sets', n)` as `n === 1 ? … : …`. Dates and numbers use `'en-GB'`.
  Exercise names come from `lib/exercise-name.ts` (`exerciseNameFor`), steps and descriptions
  from `lib/exercise-details.ts` (`instrFor`, `descFor`, `useExerciseDetails`).
- Upstream changes to locale packs, `catalogue/i18n`, the language setting or right-to-left
  layout are skipped. The api's push texts (`packages/api/*-copy.ts`, `packages/api/trainers/push-copy.ts`) hold
  English only; a new upstream English line goes in by hand.
- Upstream tests for removed mobile features and translations are pruned from this fork.
- Put new fork-only code in new files where you can, rather than inside upstream files.

## Migration

Phases, each ending with green tests and a working image (branch `migrate/vite-plus-ts`):

0. Porting workflow (this section, the skill, the script). Upstream base `e4a68a9`.
1. Bun and Vite+ for the frontend (`vp dev`, `vp build`, `vp test`, `vp check`).
2. TypeScript base: `tsconfig`, type checks in `vp check`, JS and TS side by side (pilot:
   `lib/onerm.ts`).
3. TanStack Router in place of react-router-dom (done; see "Routing" below).
4. TypeScript conversion by layer: `lib/`, `store/`, `components/`, `views/`, then `sheets.jsx`.
5. The api on Bun and Hono, in TypeScript, with its OpenAPI 3.2 spec in code (below).

`mcp/` runs TypeScript directly on Node. `packages/api/` is TypeScript on Bun, routed by Hono; its
handlers keep upstream's shape so upstream's api commits stay portable.

### The api on Bun and Hono

- **Runtime:** Bun (`oven/bun` Alpine image, `bun.lock`, `bun server.ts`). Tests are upstream's
  `node:test` files run by Bun's runner: `cd packages/api && bun run test` (`--parallel` gives each file its
  own process, which the tests rely on for their `DATA_DIR`).
- **TypeScript:** every file under `packages/api/` is `.ts` and runs as is (Bun strips the types);
  `bun run typecheck` (tsc 7) has to stay at 0 errors. The baseline is **not strict** yet
  (`"strict": false`): the JavaScript's own loose shapes were typed where they are (option bags
  get `{ key?: any; [key: string]: any }`, grown objects `Record<string, any>`, trailing
  parameters optional), so that tightening can go file by file. New code is written to strict
  standards. The frontend imports `packages/api/coach/core/` TypeScript modules by their source paths.
  `packages/api/scripts/ts-convert.ts` renames an upstream file that arrives as `.js` and rewrites the paths
  that name it.
- **Router:** `packages/api/http-app.ts` turns the route table into a Hono app. The table and the modules
  beside it keep upstream's shape, `'METHOD /path': async (req, res) => {}` with `{name}`
  parameters, and handlers still get node's `req`/`res` (through `@hono/node-server`). That is
  what keeps upstream's api commits portable: they touch handlers, and handlers did not change.
  A path parameter needs its pattern in `PARAMS` there (a new one is refused at start).
- **What changed in server.ts:** the dispatcher at the bottom, cut into `routePathOf`,
  `guard` and `fail` for `createApi`; `json()` and `readBody()` gained the OpenAPI hooks below.
  An upstream commit that edits upstream's dispatcher block is ported into those functions by hand.
- **Hono-native routes:** wrap a handler in `native()` from `http-app.ts`; it gets the Hono context
  and returns a Response, behind the same guard and error answer (`openapi/serve.ts` does).
  Convert a route only when the fork needs to change it anyway.
- **Behaviour kept on purpose:** HEAD is still a 404 (Hono would answer it with the GET route),
  the path check and body deadline still run on the raw request before Hono. No CORS: the app
  calls the api from its own origin, so there is no preflight to answer. New: a request whose Host header is not a valid host is a 400.
- **Gone:** undici. Bun's fetch has no 300-second headers timeout, so `coach/node-fetch.ts` is a
  plain fetch with an abort budget; the coach target carries Alpine's `nodejs` only for the Codex
  launcher.

### The OpenAPI spec (packages/api/openapi/)

Upstream's hand-written `packages/api/openapi.yaml` (3.1) was turned into code once and removed. The spec is
now zod (via `@hono/zod-openapi`), and the document is generated from it as **OpenAPI 3.2**
(`@asteasolutions/zod-to-openapi`'s 3.2 generator; `@hono/zod-openapi` writes 3.0/3.1 only).

- `schemas.ts`: the shared schemas (`#/components/schemas`; `ErrorBody` is the component `Error`,
  so it does not shadow the global). `routes/<tag>.ts`: one definition per route, with upstream's
  `operationId`s (three that had none were named the same way). `responses.ts`: shared answers.
  `document.ts`: adds the answers the shared machinery gives on any route (400 invalid request,
  403 origin refusal, 413, 415) and builds the document.
- **Served:** `GET /api/openapi.json`, and Swagger UI at `GET /api/docs` (from `swagger-ui-dist`,
  served by the api: the web container's CSP allows only same-origin scripts, and a LAN-only
  instance may have no internet). `bun run openapi` writes the same document to `packages/api/openapi.json`;
  a test fails when that file is stale.
- **Orval:** the frontend client is to be generated from `packages/api/openapi.json` (a file, so the
  frontend build needs no running api). Checked with Orval 8.46: a fetch client and every model,
  0 errors under strict TypeScript. Orval names the error model `Error`; rename it in the Orval
  config (`override.components.schemas`) if that clashes in the frontend.
- **Requests are validated** (`openapi/validate.ts`), the shape only: a value of the wrong JSON
  type, or outside an enum, is a 400 `{ error, code: 'invalid-request', issues }`. A missing or
  null field, and lengths, sizes, patterns and formats, stay the handler's to answer in its own
  words (a missing password is a wrong password, counted and audited). Bodies are checked where the
  handler reads them (`readBody`), after its own sign-in check; queries after the route's guard.
  `representative(schema)` marks a schema that documents without binding: the `State` document
  (the server stores it as sent), `baseRev` (another type is a 409 by design) and the push
  `deviceId` (junk is ignored, not refused).
- **Responses are checked in tests:** `bun run openapi:check` runs the suite with
  `OPENAPI_RESPONSES=check` and fails on any JSON answer its route does not describe (a status, a
  field, a type). It passes; keep it passing when a handler's answer changes. The bun-test stack
  runs with the check on and logs `openapi:` lines.
- **Porting:** a change upstream makes to `packages/api/openapi.yaml` is made in `packages/api/openapi/` instead
  (then `bun run openapi`). A new upstream route needs a definition there, or
  `openapi-routes.test.ts` fails.

### Routing

`packages/frontend/src/router/`: TanStack Router (hash history, `#/home` as before).

- `routes.ts` is the route table: path, the screen it shows (`view`) and who may see it (`gate`:
  a module, signed in, admin). App.jsx maps each view to its lazily loaded screen (`VIEWS`).
- App.jsx draws the page itself rather than through `<Outlet>`: during an edge swipe back the
  page underneath is drawn at its own location next to the current one (`Page`, `RoutePage`).
- `hooks.tsx` keeps react-router's call shapes, backed by TanStack: `useNavigate()` (`navigate('/x')`,
  `navigate(path, { replace, state })`, `navigate(-1)`), `useLocation()`, `useParams()`,
  `useSearchParams()`, `useNavigationType()`, `<Navigate>`. A view converted to TypeScript can use
  TanStack's typed `router.navigate({ to: '/plan/r/$id', params })` (`useAppRouterInstance()`).
- Only navigations made through these hooks, and the browser's back and forward, move the app; a
  raw `history.pushState` (a sheet's own entry, Modals.jsx) does not, as with react-router.
  History entries are numbered by `__TSR_index` (`lib/nav.js historyIndex()`).
- Tests wrap a screen in `<TestRouter initialEntries={['/plan/r/r1']}>` (`router/testing.tsx`) and
  mock `router/hooks.tsx` where they mocked `react-router-dom`.
- Porting an upstream route change: a `<Route>` added in upstream's App.jsx becomes a line in
  `routes.ts` plus its entry in `VIEWS`; `react-router-dom` imports become `router/hooks.tsx`.

### Converting a file to TypeScript

```bash
cd packages/frontend
node scripts/ts-convert.ts src/lib/foo.js src/lib/foo.test.js   # git mv + rewrite every import
vp check                                                         # types (strict), lint, format
vp fmt src/lib/foo.ts src/lib/foo.test.ts
vp test run src/lib/foo
```

- **Imports name the real file** (`./foo.ts`, not `./foo.js`). `packages/api/` and `mcp/` load about 40
  `packages/frontend/src/lib` modules under plain Node, which strips types (Node 22.18+) but resolves
  nothing; the codemod rewrites importers in `packages/frontend/`, `packages/api/` and `mcp/` for that reason.
- **Erasable syntax only** (`erasableSyntaxOnly`): no enums, namespaces or parameter properties.
  Use union types and `as const` objects. Type-only imports use `import type`.
- Shared document shapes live in `src/lib/domain-types.ts` and grow as code is converted. Keep
  fields optional: old backups and other devices carry older shapes.
- `tsconfig.json` is strict with `noUncheckedIndexedAccess`. Legacy modules that still need types
  carry `@ts-nocheck`. Remove the directive after typing the module and checking its callers.
- A converted file is formatted by Oxfmt (single quotes, no semicolons, 120 columns); the JS
  stays in upstream's hand-set style until its turn.
- Names that are plain strings rather than imports (`mcp/scripts/check-node-loadable.ts`'s module
  list) are printed by the codemod; update them by hand.

## Running it

```bash
docker compose up -d --build
```

`docker-compose.override.yml` tags the images locally (`opengym-fork-*:local`), so Compose never
swaps in upstream's prebuilt images, which lack this fork's changes.

## Dependencies

Every `package.json` pins exact versions. To upgrade, set the new version and run `npm install`
in that folder; in `packages/frontend/` and `packages/api/` use `bun add --exact <pkg>@<version>` (Bun, `bun.lock`). Read the package's migration guide before a major version bump.
