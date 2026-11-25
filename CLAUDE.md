# CLAUDE.md

> **This checkout is a fork: web-only, English-only, synced from upstream. Read [FORK.md](FORK.md)
> first.** Much of the map below (docs/, website/, helm/) is
> removed here (.fork/removed-paths). Don't add code to removed paths, don't add mobile-app code
> or tests (no Capacitor, pairing, bearer sessions, watch, widgets, health store), don't add code that brings
> outside data in (imports from other apps, integrations, sister apps), don't add translations or `t()`,
> pin exact dependency versions, and prefer new files over edits to upstream ones.
> Upstream changes are **ported, never merged**: use the `port-upstream` skill
> (`.claude/skills/port-upstream/SKILL.md`, `.fork/upstream-base`, `scripts/upstream-changes.ts`).

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.
For people, the same map with diagrams is [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## What this is

openGym is a self-hosted gym and body-weight tracker. Two containers (`api` + `web`) plus a
`./data` folder the user owns: no third-party account, no telemetry. Passkey (WebAuthn) login,
installable as a PWA (fork: web only, no phone or watch apps). License: AGPL-3.0-or-later; the exercise
media are licensed separately (NOTICE.md).

## Project layout

```
packages/frontend/   React 19 + Vite app (src/views, src/components, src/store, src/lib, src/sheets.tsx).
packages/api/        Backend: server.ts (fork: TypeScript on Bun, Hono router) plus small testable modules beside it.
            coach/ is the optional AI coach (core/: payload, prompts, validator, adapters).
            openapi/ defines every route (zod), the OpenAPI 3.2 document is built from it.
web/        Multi-stage Dockerfile (builds frontend, adds catalogue/media, serves with nginx) and
            nginx.conf.template (serves the app, proxies /api).
catalogue/  The exercise database: exercises/<id>.json, licensed 180 px media/.
mcp/        Optional MCP server: stdio (src/index.ts, reads DATA_DIR or the api) and Streamable
            HTTP (src/http.ts, the opt-in `mcp` container behind /mcp, scoped tokens only).
            Write tools (log_workout, routines) save through the api. docs/MCP_REMOTE.md.
scripts/    Build, CI and release helpers (scripts/README.md).
website/    opengym.ch, plain HTML/CSS/JS, deployed separately.
helm/, kubernetes/, contrib/nix/   Other ways to deploy.
docs/       Guides indexed in docs/README.md; docs/dev/ holds feature design notes.
```

## Commands

```bash
# Local stack (api + web, prebuilt or built from source)
cp .env.example .env
docker compose up -d --build

# Frontend (fork: Bun + Vite+, the `vp` CLI). Dev server with hot reload, proxies /api to :3000
cd packages/frontend && bun install && vp dev

# Tests
cd packages/frontend && vp test run                                  # the whole suite
cd packages/frontend && vp test run src/lib/progression.test.ts      # one file
cd packages/frontend && vp test run -t "some test name"              # one test by name
cd packages/frontend && vp check                                     # format (TS only), lint, types
cd packages/api && bun run test                           # fork: Bun's runner over the node:test files
cd packages/api && bun run typecheck                      # tsc, 0 errors (not strict yet)
cd packages/api && bun run openapi                        # rewrite packages/api/openapi.json (OpenAPI 3.2, for Orval)
cd packages/api && bun run openapi:check                  # the suite with every JSON answer checked against the spec
cd mcp && npm test

# Checks besides the suites
node scripts/catalogue/build.ts --check
node scripts/build-coach-assets.ts --check

# Build
cd packages/frontend && vp build
```

Frontend config is `packages/frontend/vite.config.ts` (Vite+: `lint`, `fmt`, `test` blocks). Oxfmt formats
TypeScript only; the JavaScript keeps upstream's hand-set style until each file is converted.

GitHub (`github.com/DuarteSantos8/openGym`) is the home of the project; `.github/workflows/mirror.yml`
pushes `main` and `v*` tags to the GitLab mirror (fast-forward only, never push or merge there).
Pull requests are gated by `.github/workflows/test.yml` upstream (the fork has no CI files).

## Architecture

### Frontend (`packages/frontend/src`)

- **`store/useStore.ts`**: a single Zustand store holding the client-side app state (`S`),
  persisted to `localStorage` (`gym_state_v1`) and debounce-pushed to the server when signed in
  (`pushState`, see `lib/api.ts`). `store/useUI.ts` holds ephemeral UI state
  (modals, active sheet, rest timer) separately from persisted data.
- **`lib/`**: pure, framework-free helpers, each paired with a same-directory `*.test.ts`. The
  domain logic lives here, most importantly:
  - `progression.ts`: the progression-rule engine (linear, Greyskull LP, double and triple
    progression, time-based). Rules implement a shared policy interface.
  - `onerm.ts`: estimated 1RM from logged sets (several formulas).
  - `finish-workout.ts`: reduces a completed session back into state (weights advance, PRs).
  - `recovery.ts` / `recovery-view.ts`: the fatigue and muscle-recovery model.
  - `warmup-ramp.ts` (+ `warmup-snap.ts`): automatic warm-ups by load, a slot's own warm-up rows,
    rounded to the active gym (plates.ts dropGrid); history.ts rerampWarmups keeps them aimed.
  - `coach-adapt.ts`: applies the Coach's changes to the workout in progress (the `adapt` job).
  - `workout-model.ts`, `supersetFlow.ts`: the in-session workout state machine.
  - `sync-merge.ts`: the field-by-field merge behind the 409 retry (see "Sync" below).
  - `exercises.ts` / `exercises-data.ts`: the exercise library (5,632 catalogue exercises plus
    user-defined ones). `exercises-data.ts`, `instr/en.ts` and `exercise-desc/en.ts` are
    generated from `catalogue/` by `scripts/catalogue/build.ts`; never edit them by hand.
  - `api.ts`: the only place that talks to the backend (`fetch` wrapper, session flows).
  - CONTRIBUTING.md is explicit: **anything that decides what you lift next, or reads a logged
    session back, is a pure helper here with a unit test beside it.**
- **Body measurements (`lib/measurements.ts`, `views/Measurements.tsx`)**: one check-in per day.
  Built-in circumferences and legacy custom fields store cm and follow the profile's cm/in
  display. Custom definitions may specify `unit: 'cm' | 'in' | '%' | 'kg' | 'lb' | 'none'`; that
  display choice stays fixed when the profile switches kg/lb. Custom values store canonical cm, kg
  (to 0.001 kg so a tenth of a pound round-trips), percent (0 to 100) or a plain number. Each
  custom reading also carries its unit, preserving its meaning in backups without definitions.
  Once values exist, the unit selector permits cm/in or kg/lb conversions within the recorded
  type; a different type needs a new field. The body CSV export names a custom column with its
  unit, "Muscle ratio (%)". There is no CSV import (fork: everything is logged by hand).
- **`views/`**: one file per screen. Fork: routed by TanStack Router (`src/router/routes.ts`,
  hooks in `src/router/hooks.tsx`; App.tsx draws the pages). See FORK.md "Routing".
- **`sheets.tsx`**: the bottom sheets (exercise picker, exercise config, workout detail, plan
  import...). It is large; a new sheet can go into `components/` as its own file.
- **`components/`**: shared UI (charts, modals, timers, media).
- **Text** (fork): English only, written as plain strings. No `t()`, no locale packs (FORK.md).

### API (`packages/api/server.ts`)

Fork: TypeScript on Bun, routed by Hono (`packages/api/http-app.ts`, FORK.md "The api on Bun and Hono");
the handlers still take node's `req`/`res`. The OpenAPI 3.2 spec is code in `packages/api/openapi/`
(zod; validated requests, `/api/openapi.json`, `/api/docs`). Requests are dispatched through a `routes` object keyed by
`'METHOD /path'` (e.g. `routes['GET /api/health']`); add an endpoint by adding a key and its definition
in `packages/api/openapi/routes/` (`openapi-routes.test.ts` compares them; `bun run openapi` rewrites `packages/api/openapi.json`). State is JSON under `DATA_DIR`:
`db.json` (users, credentials, push subscriptions, invites) and `state-<uid>.json` per user,
written temp-then-rename (`durable.ts`). Custom-exercise photos and videos live in
`DATA_DIR/uploads` (`media.ts`). Auth is WebAuthn passkeys (`@simplewebauthn/server`), an optional
password, and a signed session cookie (HMAC with `DATA_DIR/secret`); no bearer sessions. Optional pieces are gated by env vars: `ADMIN_UIDS`, `INVITE_ONLY`,
`ALLOW_GUEST`, `PASSWORD_LOGIN`, `AUDIT_*`, `API_TOKENS` (scoped `ogt_` tokens, `tokens.ts`,
docs/API_TOKENS.md: never a session, only `/api/token/*`; the calendar feed, `calendar-feed.ts`, is a
token of its own kind, sealed with `sealed.ts`). Web Push (`web-push`, VAPID keys in `data/vapid.json`)
drives rest-timer and reminder notifications.

### Sync

Each profile is one document with a server revision. A device PUTs with the revision it last saw;
if another device wrote in between, the server answers 409 with the current document and the
client merges (`lib/sync-merge.ts`) and retries. Every change carries its own stamp, per setting
and per field, so the newest edit of each wins and deletions stay deleted.

### Code that exists twice on purpose

The API image cannot import the frontend, so some rules are hand-copied. Change both sides
together: `lib/sync-merge.ts` and `packages/api/sync-stamps.ts` (parity test), `lib/glyphs.ts` and
`packages/api/coach/core/glyphs.ts` (parity test), `lib/nudge.ts` and `packages/api/nudge.ts`, `lib/queue.ts` and
`packages/api/queue.ts` (mirrored test cases only, nothing compares the code). The api's push texts
(`packages/api/*-copy.ts`, `packages/api/trainers/push-copy.ts`) hold the same English as the frontend's copy.

### MCP server (`mcp/src`)

Stdio MCP bridge (`@modelcontextprotocol/sdk`) that reads one user's data straight from
`DATA_DIR`. `state.ts` loads and derives the data, `tools.ts` defines the read tools (zod schemas),
`labels.ts` maps keys to readable labels, `index.ts` wires it together. The one write tool,
`log_workout` (`write-tools.ts`), never writes the file: it builds the workout with
`packages/frontend/src/lib/log-workout.ts` and saves it with `PUT /api/token/data` over a scoped `ogt_`
token (`api-client.ts`). See `mcp/README.md`.

### Passkeys and self-hosting constraints

WebAuthn passkeys are bound to an exact hostname (`RP_ID`) and need HTTPS (localhost excepted).
Read `docs/SELF_HOSTING.md` before touching auth, session or notification code; it documents the
env-var contract (`RP_ID`, `ORIGIN`, `PORT`, `WEB_PORT`, `NGINX_PORT`, `BACKEND`, `SESSION_DAYS`,
`ADMIN_UIDS`, `INVITE_ONLY`, `ALLOW_GUEST`, `AUDIT_*`, `VAPID_SUBJECT`) that real deployments
depend on.

### Docker / deploy

`docker-compose.yml` has two services, `api` and `web`. The web image builds `packages/frontend/`, copies
`catalogue/media` into it as `/exercise-media/`, and nginx proxies `/api` to the api (one origin,
which passkeys require). `web/nginx.conf.template` is rendered from env vars at start
(`NGINX_PORT`, `BACKEND`, `PORT`), so remapping works against prebuilt images.

### Exercise media (licence, read before touching media)

The stills and animations are licensed from Gym visual, not AGPL. Only 180 px files may be in the
repository, CI, the web image, the demo or a self-hosted server (`scripts/catalogue/check-media.ts`
enforces it). Never commit, upload or serve anything larger, and
never feed the media to an AI tool.

## Guidelines from CONTRIBUTING.md worth knowing before changing code

- **Dependency-light is a hard constraint.** Frontend: React + Router + Zustand. `packages/api/`: four dependencies in this fork (`hono` and `@hono/node-server` in, undici out).
  New dependencies are a hard sell either side.
- Don't commit `data/`. Don't add or replace anything in `catalogue/media/`.
- Training-logic changes (progression, 1RM, session read-back) need a unit test in `src/lib`
  beside the code.
- User-facing text: plain and human, no em dashes. CHANGELOG.md is written at release time.
