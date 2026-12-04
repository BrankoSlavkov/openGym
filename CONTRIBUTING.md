# Contributing to openGym

Thanks for taking a look. openGym is deliberately small and light on dependencies, and the aim is
to keep it that way: easy to read, easy to self-host.

## Project layout

```
packages/frontend/  Solid 2, TypeScript and Vite+ web app (src/views, src/components, src/store, src/data, src/lib).
packages/api/       Bun and Hono API. coach/ is the optional AI coach. openapi.json describes the routes.
web/       Docker build and nginx configuration for serving the frontend.
mcp/       Optional MCP server for clients such as Claude Desktop and Cursor. See mcp/README.md.
packages/shared/  Domain types and helpers shared by the workspaces.
scripts/   Build and release helpers (scripts/README.md).
catalogue/ The exercise catalogue: one JSON file per exercise, translations in i18n/, and the
           licensed 180 px stills and animations in media/ (catalogue/README.md).
```

See [the monorepo guide](MONOREPO.md) for workspace commands and API client generation.

## Running for development

```bash
cp .env.example .env
docker compose up -d --build      # api + web on :8080

bun install --frozen-lockfile
bun run dev
bun run test:web
bun run test:api
bun run test:mcp
```

## Guidelines

- **Keep it dependency-light.** The frontend uses Solid 2 (`solid-js` and `@solidjs/web`),
  `@solidjs/router`, `@lucide/solid`, `solid-sonner` and `@stylexjs/stylex`. Orval generates the
  typed fetch client. Explain why any new dependency is needed.
- **Match the style.** Small components, clear names, comments only where the *why* isn't obvious.
  App and UI state live in `src/store`, server queries and writes in `src/data`, and pure helpers
  in `src/lib`. Use store `.select()` for reactive reads. Follow the linter and formatting
  guidance in [CLAUDE.md](CLAUDE.md#commands).
- **Don't commit** `data/`; it is gitignored. Don't add or replace anything in
  `catalogue/media/`: the stills and animations are licensed from Gym visual, 180 px at most, and
  not open to contributions (see [NOTICE.md](NOTICE.md)).
- **Exercise fixes and translations go through `catalogue/`**, one JSON file per exercise and one
  per language. [catalogue/README.md](catalogue/README.md) explains the fields and how the app is
  built from them; don't edit the generated `packages/frontend/src/lib/exercises-data.ts` by hand.
- **Click through what you touched**, including the workout flow, in a browser before opening a
  pull request.
- **Training logic gets a unit test.** Anything that decides what you lift next, or reads a logged
  session back, belongs in a pure helper in `src/lib` with a test beside it. These rules are easy
  to get subtly wrong and nearly impossible to check by clicking; the progression engine has had
  real bugs that only a test caught.
- **Some rules exist twice on purpose**, once in `packages/frontend/src/lib/` and once in `packages/api/` (sync,
  queue, nudge, routine icons), because the API image can't import the frontend. Change both in the
  same pull request. [See the pairs in CLAUDE.md](CLAUDE.md#code-that-exists-twice-on-purpose).
- **Leave CHANGELOG.md alone.** Release notes are written at release time, from the merged pull
  requests.
## Using AI tools

openGym itself is developed with Claude Code (see
[How openGym is built](README.md#how-opengym-is-built)), and [`CLAUDE.md`](CLAUDE.md) holds the
project context for it. You're welcome to use whatever tools you like for a pull request. The bar
is the same either way: you understand the change, it's tested, and you can answer questions about
it in review.

## Good first issues

- More starter plans
- Exercise translations: any language in `catalogue/i18n/` with gaps, or a new one
  (see [catalogue/README.md](catalogue/README.md#translating))
- Percentage or training-max programming (5/3/1 style) on top of the progression engine in
  `src/lib/progression.ts`; the policy interface is already there
- Accessibility passes on the workout and chart screens

## Where to ask what

| You have | Goes to |
| --- | --- |
| A quick question, or you'd rather chat | [Discord](https://discord.gg/e62jY6fwVb) |
| A question, or self-hosting that won't behave | [Discussions → Q&A](https://github.com/DuarteSantos8/openGym/discussions/categories/q-a) |
| An idea you're not sure about yet | [Discussions → Ideas](https://github.com/DuarteSantos8/openGym/discussions/categories/ideas) |
| A reproducible bug | [Issues](https://github.com/DuarteSantos8/openGym/issues) |
| A change you've already built | [A pull request](https://github.com/DuarteSantos8/openGym/pulls) |
| A security problem | [Private report](https://github.com/DuarteSantos8/openGym/security/advisories/new), see [SECURITY.md](SECURITY.md) |

An answered question in Discussions is worth more than the same answer in a chat log, because the
next person searching "passkey login fails behind my reverse proxy" finds it. If a Discord answer
turns out to be worth keeping, it belongs in Discussions afterwards.

## Reporting bugs

Open an issue with what you did, what you expected, what happened, and your browser and OS. For
login or passkey problems, include your `RP_ID` and `ORIGIN` (not the contents of `data/`); most
login issues are an origin mismatch.

## Contributor License Agreement

Before your first pull request is merged, you sign the [Contributor License Agreement](CLA.md) once,
by commenting the sentence the CLA check asks for on your pull request. It covers all your past and
future contributions. You keep the copyright in your work; openGym may use and relicense it, for future releases. Every version released
under the [GNU AGPL v3.0](LICENSE) stays available under it.
