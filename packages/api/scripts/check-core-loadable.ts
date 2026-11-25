#!/usr/bin/env node
/* Does api/coach/core/ still load under plain node?
 *
 * The core is imported by two runtimes: Bun on the server and Vite for the web app.
 * Vite forgives things node does not — `?raw`, `import.meta.glob`, JSON without an import
 * attribute — so a change made with the frontend in mind can leave vitest green and kill the
 * server at startup. mcp/scripts/check-node-loadable.ts exists because exactly that happened
 * once. Run by bare `node` on purpose — being outside vitest IS the check.
 */
import { readdirSync } from 'node:fs';

const CORE = new URL('../coach/core/', import.meta.url);
const files = readdirSync(CORE).filter(f => f.endsWith('.ts')).sort();
const adapters = readdirSync(new URL('adapters/', CORE)).filter(f => f.endsWith('.ts')).sort().map(f => 'adapters/' + f);

let failed = 0;
for (const m of [...files, ...adapters]) {
  try {
    await import(new URL(m, CORE).href);
    console.log(`  ok    core/${m}`);
  } catch (e) {
    failed++;
    console.error(`  FAIL  core/${m} — ${e instanceof Error ? e.message : String(e)}`);
  }
}
// And the server's own use of it, which pulls the whole graph transitively.
try {
  await import(new URL('../coach/jobs.ts', import.meta.url).href);
  console.log('  ok    jobs.ts');
} catch (e) {
  failed++;
  console.error(`  FAIL  jobs.ts — ${e instanceof Error ? e.message : String(e)}`);
}

if (failed) {
  console.error(`\n${failed} module(s) do not load under plain node — the api would not start.`);
  process.exit(1);
}
console.log('\napi/coach/core loads under plain node.');
