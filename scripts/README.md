# scripts/

Build and release helpers. Each script explains itself at the top; this page says which one you
want. Run them from the repository root with Node 22 unless noted.

## Checks (keep them working)

| Script | What it does |
|---|---|
| `build-coach-assets.ts` | `packages/api/coach/core/library-data.ts` and `prompts.ts`, the Coach's copy of the catalogue and its prompts. `--check` in CI |
| `build-coach-library.ts` | Old name of the one above, only forwards to it |
| `catalogue/validate.mjs` | Checks every entry in `catalogue/` (fields, words, ids) |
| `catalogue/build.mjs` | Builds the app's exercise files from `catalogue/`. `--check` fails when they are out of date |
| `catalogue/check-media.ts` | Fails on any media file over 180 px (the licence) or in a format the app can't show |
| `catalogue/stage-media.ts` | Copies the 180 px stills and animations next to a built app (the demo) |

## Used when you change something

| Script | When |
|---|---|
| `catalogue/migration-check.mjs` | Before a catalogue change ships: compares old and new catalogue on copies of real profiles |

Frontend-only helpers (bundle size, the service worker stamp) live in
`packages/frontend/scripts/`, and the API's in `packages/api/scripts/`.

## Kept for the record

One-off scripts from building the v1.4.0 exercise database. Nothing calls them any more; they show
how `catalogue/` was put together.

| Script | What it did |
|---|---|
| `catalogue/drafts-from-pack.py` | Listed the Gym visual exercises the catalogue did not have yet |
| `catalogue/import-drafts.mjs` | Folded those drafts into `catalogue/` |
