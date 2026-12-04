# TypeScript workspace migration

Install at the repository root with `bun install --frozen-lockfile`. The root `bun.lock`
is the workspace lock. Shared development tools (TypeScript, Vite/Vite Plus, Vitest, and
Node/Bun types) are declared once in the root package. Workspace scripts resolve them from
the root installation. Runtime dependencies stay declared in each consuming workspace so
filtered production installs remain complete; shared Zod versions come from the root catalog. Existing `packages/api/`, `packages/frontend/`, and `mcp/` paths remain workspace
applications; reusable domain models and coach functions live in `packages/shared`.

- `bun run dev`: API watch mode and frontend development server.
- `bun start`: regenerate OpenAPI and the Orval fetch client, then start the API.
- `bun run generate`: regenerate the API schema and frontend client without a server.
- `bun run build`: regenerate and build the frontend.
- `bun run --cwd packages/frontend typecheck:tests`: check converted frontend tests and their imports.
- `bun run typecheck`: API, frontend, shared, MCP and TypeScript tooling.
- `bun run test:api` / `bun run test:web` / `bun run test:mcp`: application suites.

The API and frontend root test commands cap workers at two to avoid memory contention.
From `packages/frontend`, use `vp dev` for the development server, `vp test run --maxWorkers=2`
for the suite, and `vp build` followed by `bun run bundle:check` to build and check the bundle.
Run `bun run typecheck`, `bun run typecheck:tests`, and `node scripts/solid-check.ts` there
to check app types, test types, and Solid conventions.

Compiler defaults are shared in `tsconfig.base.json`; application configs retain runtime-specific
libraries and existing strictness settings. MCP production code and shared code are strict.

`cd packages/api && bun start` uses the same root startup script. Bun watch mode tracks API imports,
so API restarts through `bun run dev` regenerate the client too. Generation failure prevents
startup. Direct `bun packages/api/server.ts` is a low-level test entrypoint that bypasses generation.

Orval reads the checked-in OpenAPI schema without a running server and generates typed fetch
functions that use the app's API transport for session, subpath, cancellation and error handling.
The Solid stores built on `store/create-store.ts` manage offline-first workout data and transient
UI state. Components subscribe to store slices with `select`.

Docker application builds use the repository root as context, for example:
`docker build -f packages/api/Dockerfile .`. Compose supplies this context. The API image regenerates
on startup; the web image regenerates during its build. MCP copies shared code for its imports.

MCP production modules, provider HTTPS adapters, and the frontend API helpers are now
TypeScript. Frontend reads for tokens, calendar feeds, trainer/member sharing and the Community
library use `dataQuery` in `src/data/`, built on the Solid router's `query()`. Writes through
`dataAction` revalidate affected reads. `src/lib/query-client.ts` supplies a small standalone
cache for imperative reads such as configuration loading. Coach operations use the generated
client with the existing polling cadence. Account changes clear cached reads and cancel those
in flight.

Application sources and tests use `.ts` and `.tsx`. Previously unchecked modules that still
need types carry an explicit `@ts-nocheck` directive. Frontend production and MCP keep their
strict settings, frontend tests check fixtures separately, and the API retains its existing
non-strict settings. Vite compiles the TypeScript service worker to the public `sw.js` URL.
Standalone TypeScript tooling continues to run directly in Node. The root Bun lock is canonical for
all workspaces and Docker installs.

The API requires a PostgreSQL connection in `DATABASE_URL`. Its startup applies the checked-in
schema migrations. After editing `packages/api/db/schema.ts`, generate the next migration with
`bun run --cwd packages/api db:generate --name <name>`. The PostgreSQL integration test uses a temporary
database. Set `TEST_DATABASE_URL` to a test server with permission to create a database, then run
`bun test packages/api/test/server-postgres.test.ts`.


Run the offline workout browser smoke test with `bunx playwright install chromium` and
`bun run test:browser`. The test needs Docker and OpenSSL. It builds the frontend and runs the
API over loopback HTTPS with a temporary PostgreSQL container, then removes the test instance.
