# AGENTS.md

Instructions for coding agents (Codex, Claude Code or any other) working in this repository.

1. Read **CLAUDE.md** (project map, commands, rules) and **FORK.md** (this is a web-only,
   English-only fork; what is removed and why). Their rules apply to every agent, not only Claude.
2. The frontend uses **Solid 2**. **migration-plan.md** is the plan, the
   log and the list of work packages. Pick a package from its "Handoff: work packages" section; each
   one says its branch, its scope, the files it may touch and how it is checked. Update the plan's
   status column and log when a package lands.
3. Tooling facts that are easy to get wrong (all explained in migration-plan.md):
   - Frontend: `cd packages/frontend`. Bun + Vite+ (`vp`). Tests: `vp test run <paths>`; the whole
     suite: `vp test run --maxWorkers=2` (about 7 minutes). Types: `bun run typecheck` and
     `bun run typecheck:tests` (both must be 0 errors). Solid rules: `node scripts/solid-check.ts`.
   - Do **not** run `vp fmt` or `vp check --fix`: they currently use the repository root's config and
     rewrite files with double quotes. Format frontend files with oxfmt directly and the frontend's
     style: `{"singleQuote":true,"semi":false,"printWidth":120}` in a temp file, then
     `node node_modules/.bun/oxfmt@0.79.0*/node_modules/oxfmt/bin/oxfmt -c <that file> <files>`.
   - The pre-commit hook (`.vite-hooks/pre-commit`) is known broken for the same reason; commit with
     `git commit --no-verify`.
   - `packages/frontend/src/generated` is a git-ignored symlink to the current generated API client.
     Leave it alone: never `git checkout` or `git add -f` it. Pointing it back at an old client makes
     the next typecheck generate another copy (`src/.generated-*`).
   - Use `.tsx` for JSX and `.ts` for other TypeScript. The frontend defaults to Solid JSX. A test
     that exercises Solid reactivity needs `// @vitest-environment happy-dom`. See
     [CONVERTING.md](packages/frontend/CONVERTING.md) for bringing upstream UI changes into Solid.
4. Commit messages end with a `Co-Authored-By:` line for the agent that wrote the change. Do not push
   or merge unless the person running you asks.
