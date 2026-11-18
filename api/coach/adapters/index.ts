/* Provider adapters. Everything above this layer speaks one interface:
 *
 *   check(cfg, env)                                  → { ok, version?, error? }
 *   invoke({ prompt, jobDir, env, model, timeoutMs }) → { code, text, stderr, timedOut, spawnError }
 *   spawns                                             true when a job runs a child process
 *
 * `spawns` decides whether the privilege drop is required before a job may run. The three
 * runtime-backed adapters say true; the HTTPS ones in ../core/adapters say false, because a
 * fetch has no process to drop privileges on and must not be refused for lacking one.
 *
 * Adding a provider is a file here plus a row in config.PROVIDERS. Nothing else in the
 * codebase — routes, jobs, payload, validation, UI — knows which one is configured.
 */
import { fileURLToPath } from 'node:url';
import { run } from './spawn.ts';
import claude from './claude.ts';
import codex from './codex.ts';
import anthropic from '../core/adapters/anthropic.ts';
import openai from '../core/adapters/openai.ts';
import gemini from '../core/adapters/gemini.ts';
import minimax from '../core/adapters/minimax.ts';
import openrouter from '../core/adapters/openrouter.ts';
import compatible from '../core/adapters/compatible.ts';
import chatgpt from './chatgpt.ts';
import { on as chatgptPlanOn } from '../chatgpt-plan.ts';
import type { AdapterCheck, FetchOptions, InvokeOptions, ModelListing, ProviderEnvironment, SourceLink } from '../core/adapters/types.ts';
import type { ProviderConfig } from '../core/providers.ts';

/** What every provider adapter offers (the header above), the runtime and the HTTPS ones alike. */
export interface Adapter {
  id: string; spawns: boolean; runtime?: string; cli?: string; needsRuntime?: boolean;
  // Methods (not function properties): each adapter narrows what it reads of these.
  check(cfg?: ProviderConfig | null, env?: ProviderEnvironment | null, opts?: FetchOptions): Promise<AdapterCheck>;
  models?(cfg?: ProviderConfig | null, env?: ProviderEnvironment | null, opts?: FetchOptions): Promise<ModelListing>;
  invoke(opts: InvokeOptions & { jobDir?: string }): Promise<{
    code: number | null; text: string; stderr?: string; timedOut?: boolean; spawnError?: boolean; model?: string; sources?: SourceLink[];
  }>;
}

/**
 * The in-repo fake provider. Ships with the image on purpose: it is what CI drives, and it
 * lets an instance owner see the entire Coach loop — intake, proposal, apply, revert —
 * before deciding whether to connect a real account to it.
 */
const FIXTURE = fileURLToPath(new URL('../fixture-cli.ts', import.meta.url));
const fixture = {
  id: 'fixture',
  spawns: true,
  cli: process.execPath,
  async check() { return { ok: true, version: 'fixture' }; },
  async invoke({ prompt, jobDir, env, timeoutMs }: { prompt?: string; jobDir?: string; env?: ProviderEnvironment | null; timeoutMs?: number }) {
    const r = await run(process.execPath, [FIXTURE], {
      stdin: prompt, cwd: jobDir, timeoutMs,
      // The fixture needs its mode knob, which the sanitised job env deliberately drops.
      env: { ...env, FIXTURE_MODE: process.env.FIXTURE_MODE || '' },
      asCoach: false   // a temp dir owned by root in tests; the fixture reads only stdin anyway
    });
    return { ...r, text: (r.stdout || '').trim() };
  }
};

/* claude is registered unconditionally, and that is safe because claude.js imports the SDK
   lazily: on the default image the module loads, check() reports the runtime as absent, and
   isConnected() keeps the Coach out of /api/config entirely. Codex is here too, and unlike
   the SDK its runtime is a CLI binary, so its absence shows up as a spawn error from check(). */
// chatgpt exactly when config.PROVIDERS has its row (COACH_CHATGPT_PLAN=on, a preview).
const ADAPTERS: Record<string, Adapter> = { fixture, claude, codex, anthropic, openai, gemini, minimax, openrouter, compatible, ...(chatgptPlanOn() ? { chatgpt } : {}) };
export const adapterFor = (provider: unknown): Adapter | null => (typeof provider === 'string' && Object.hasOwn(ADAPTERS, provider) ? ADAPTERS[provider] : undefined) || null;
export default ADAPTERS;
