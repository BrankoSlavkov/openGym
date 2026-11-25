/* Running Coach jobs, and owning their results.
 *
 * Why the server owns proposals instead of the synced state blob: a client PUTs its whole
 * state and the newest `_ts` wins. A scheduled review that wrote its proposal in there would
 * be erased without trace by the next device to sync an older copy. So the proposal lives
 * here, in a file this server alone writes, until the user decides what to do with it — at
 * which point the *client* applies it to the plan and the outcome joins the synced log, which
 * is exactly where an audit trail belongs.
 *
 * Everything here is deliberately in-process and file-backed. A single-core box running one
 * household's gym app does not need a job queue with a broker; it needs jobs that cannot pile
 * up, cannot run forever, and cannot lie about what happened when the container restarts.
 */
import type { Documents } from '../db/documents.ts';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import * as cfgStore from './config.ts';
import { adapterFor } from './adapters/index.ts';
import * as payloadLib from './core/payload.ts';
import { runPipeline } from './core/pipeline.ts';
import { extractJSON } from './core/parse.ts';
import { userMessageFor } from './core/failure.ts';
import { hashPlan } from './core/plan-hash.ts';
import { buildPrompt } from './core/prompt.ts';
import { waitingProposal } from './core/pending.ts';
import type { PendingProposal } from './core/pending.ts';
import type { ReviewCoach } from './core/due.ts';
import { handleFor } from './handle.ts';
import { fetchFor } from './node-fetch.ts';
import { privilegeRefusal, unprivilegedIds } from './adapters/spawn.ts';
import { isRecord } from '../narrow.ts';
import { cohortForPayload, invalidate as invalidateCohort } from './cohort.ts';

// The prompt assembly, the plan fingerprint and the invoke→parse→validate→repair loop all
// live in ./core now. Re-exported so nothing that
// reached them through this module has to move.
export { hashPlan, buildPrompt };

type Daily = { date: string; count: number };
type Current = { id: string; kind: string; state: string; startedAt: number };
/** A proposal waiting for the person (core/pending.ts reads it too). */
export type Pending = PendingProposal & { id?: string; iteration?: number; bundle?: unknown; changes?: unknown[] };
type HistoryRow = Record<string, unknown> & { id?: string; kind?: string; outcome: string; at: number; errorClass?: string | null; message?: string; trigger?: string; reading?: string };
/** DATA_DIR/coach/<uid>.json */
export type CoachUserRec = { daily: Daily | null; current: Current | null; pending: Pending | null; history: HistoryRow[]; share?: boolean };
/** The profile document, as far as the queue reads it (the payload builder reads the rest). */
export type CoachState = Record<string, unknown> & {
  coach?: ReviewCoach & { consent?: { agreedAt?: unknown } | null; web?: unknown };
  modules?: { coach?: boolean };
  reminder?: { tz?: string | null };
  workouts?: { end?: number | null; d?: string }[];
};
export type JobOpts = {
  kind: string; trigger?: string; workoutId?: unknown; intake?: unknown; note?: unknown; refine?: unknown;
  today?: unknown; routines?: unknown; focus?: unknown; activeId?: unknown;
};
type Job = {
  id: string; uid: string; forgetSeq: number; kind: string; trigger: string; workoutId: string | null; intake: unknown;
  note: string | null; refine: string | null; today: unknown; routines: unknown[] | null;
  focus: { entry: unknown; reason: unknown } | null; activeId: string | null; state: string; startedAt: number;
};
type JobResult = { outcome: string; errorClass?: string; detail?: string | null; pending?: Pending | null; reading?: string };

const DATA = process.env.DATA_DIR || '/data';
const COACH_DIR = path.join(DATA, 'coach');

// Ten minutes by default: a thinking model can take several, and the answer streams (#1035), so
// the wait is a live connection. A local model on a small CPU box can need more still.
// COACH_JOB_TIMEOUT_MS overrides, never below one minute.
export const TIMEOUT_MS = Math.max(60000, Number(process.env.COACH_JOB_TIMEOUT_MS) || 10 * 60000);
const MAX_CONCURRENT = 2;          // these are minutes-scale jobs on often-single-core boxes
const PENDING_DAYS = 14;           // FR-33
const HISTORY_MAX = 20;

let documents: Documents | undefined;
let profiles: { read(uid: string): Promise<CoachState | null>; ids(): string[] } | undefined;
export function setStorage(store?: Documents, state?: typeof profiles) {
  documents = store;
  profiles = state;
}

/* ---------- per-user store ---------- */

const safe = (uid: unknown) => String(uid).replace(/[^a-zA-Z0-9_-]/g, '');
const userFile = (uid: string) => path.join(COACH_DIR, safe(uid) + '.json');
const EMPTY: CoachUserRec = { daily: null, current: null, pending: null, history: [] };

export function readUser(uid: string): CoachUserRec {
  // Fork: the server's own file, read as written over the empty record (the trust boundary).
  try { return { ...EMPTY, ...(documents ? documents.read('coach-user', uid) as Partial<CoachUserRec> : JSON.parse(fs.readFileSync(userFile(uid), 'utf8'))) } as CoachUserRec; }
  catch { return { ...EMPTY }; }
}
function writeUser(uid: string, rec: CoachUserRec) {
  if (documents) return documents.write('coach-user', uid, rec);
  fs.mkdirSync(COACH_DIR, { recursive: true, mode: 0o700 });
  const file = userFile(uid), tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(rec), { mode: 0o600 });
  fs.renameSync(tmp, file);
}
function patchUser(uid: string, patch: Partial<CoachUserRec>) {
  const rec: CoachUserRec = { ...readUser(uid), ...patch };
  writeUser(uid, rec);
  return rec;
}
/** Consent revoked, profile deleted, "reset everything" — no server-side residue (FR-51).
 *  Today's job count is the one thing that stays: it is the spending record the daily cap
 *  reads, not the profile's data, and forgetting must not hand out a fresh cap; the record
 *  outlives the day only until the next job or forget touches it, and counts for nothing once
 *  the date has passed. A job still waiting in the queue is dropped here; one already mid-call
 *  is cancelled where the adapter can be (the HTTP ones — a spawned runtime runs to its end),
 *  and either way finishes without writing anything back (see finish). */
export function clearUser(uid: string) {
  const { daily } = readUser(uid);
  removeUserRecord(uid);
  if (daily?.date === todayISO()) writeUser(uid, { ...EMPTY, daily });
  const queued = queue.findIndex(j => j.uid === uid);
  if (queued >= 0) queue.splice(queued, 1);
  inflight.delete(uid);
  aborts.get(uid)?.abort();
  forgetSeq.set(uid, (forgetSeq.get(uid) || 0) + 1);
  invalidateCohort();
}

/** The account is deleted: its Coach record (plans waiting for a yes, the history, the
 *  compare-with-others switch) goes with it, today's count too, and any job of its stops. */
export function removeUser(uid: string) {
  clearUser(uid);
  removeUserRecord(uid);
}

/** Every profile with a state file — the population a cohort is drawn from. */
function removeUserRecord(uid: string) {
  if (documents) return documents.remove('coach-user', uid);
  try { fs.unlinkSync(userFile(uid)); } catch { /* nothing kept */ }
}

export function listUserIds() {
  if (profiles) return profiles.ids();
  try {
    return fs.readdirSync(DATA).filter(f => /^state-[a-zA-Z0-9_-]+\.json$/.test(f)).map(f => f.slice(6, -5));
  } catch { return []; }
}

/* ---------- "compare with others" opt-in ----------
   Held here, in the server's own per-profile record, rather than in the synced state: the
   flag decides whether this person's numbers reach other people, and a stale device syncing
   an older copy of S must not be able to flip it back on. */
export const isSharing = (uid: string) => !!readUser(uid).share;
export function setShare(uid: string, share: unknown) {
  patchUser(uid, { share: !!share });
  invalidateCohort();
  return !!share;
}

export async function readState(uid: string): Promise<CoachState | null> {
  if (profiles) return profiles.read(uid);
  try { return JSON.parse(fs.readFileSync(path.join(DATA, 'state-' + safe(uid) + '.json'), 'utf8')); }
  catch { return null; }
}

/* ---------- caps ---------- */

const todayISO = () => new Date().toISOString().slice(0, 10);
function bumpDaily(uid: string) {
  const rec = readUser(uid);
  const d = todayISO();
  const daily = rec.daily?.date === d ? { date: d, count: rec.daily.count + 1 } : { date: d, count: 1 };
  patchUser(uid, { daily });
  return daily.count;
}
export function capState(uid: string) {
  const caps: Partial<cfgStore.CoachConfig['caps']> = cfgStore.load().caps || {};
  const rec = readUser(uid);
  const used = rec.daily?.date === todayISO() ? rec.daily.count : 0;
  return { used, limit: caps.perProfileDaily || 0 };
}
// The instance-wide count is kept the same way in coach.json, not read off the job log: the
// log keeps its last hundred entries, and a count that stops at a hundred is not a cap.
function bumpInstanceDaily() {
  const cur = cfgStore.load().daily;
  const d = todayISO();
  cfgStore.save({ daily: cur?.date === d ? { date: d, count: cur.count + 1 } : { date: d, count: 1 } });
}
function instanceUsedToday() {
  const daily = cfgStore.load().daily;
  return daily?.date === todayISO() ? daily.count : 0;
}

/* ---------- status ---------- */

/** What the client polls. Expiry is enforced lazily here rather than on a timer. */
export function status(uid: string) {
  const rec = readUser(uid);
  if (rec.pending && rec.pending.expiresAt && rec.pending.expiresAt < Date.now()) {
    archive(uid, rec, 'expired');
    // Same shape as every other answer: the poll that happens to be the one which expires a
    // proposal must not be the one where the client's cap readout goes undefined.
    return { job: null, pending: null, cap: capState(uid) };
  }
  return {
    job: rec.current ? { id: rec.current.id, kind: rec.current.kind, state: rec.current.state, startedAt: rec.current.startedAt } : null,
    pending: rec.pending || null,
    cap: capState(uid),
    // How the most recent job ended, so the chat can say "nothing to change" or "that failed"
    // in the Coach's own bubble rather than leaving a job that silently stopped appearing.
    last: lastOutcome(rec)
  };
}
function lastOutcome(rec: CoachUserRec) {
  const h = (rec.history || []).at(-1);
  return h ? { id: h.id, kind: h.kind, outcome: h.outcome, errorClass: h.errorClass || null, at: h.at, ...(h.message ? { message: h.message } : {}), ...(h.trigger === 'scheduled' ? { trigger: 'scheduled' } : {}), ...(h.reading ? { reading: h.reading } : {}) } : null;
}
function archive(uid: string, rec: CoachUserRec, outcome: string) {
  const history: HistoryRow[] = [...(rec.history || []), {
    id: rec.pending?.id, kind: rec.pending?.kind, outcome, at: Date.now()
  }].slice(-HISTORY_MAX);
  patchUser(uid, { pending: null, history });
}

/* ---------- the queue ---------- */

const queue: Job[] = [];
let running = 0;
const inflight = new Set<string>();     // uids with a job queued or running (FR-07 single-flight)
const forgetSeq = new Map<string, number>();    // uid → bumped by every clearUser; a job carries the value it saw at enqueue
const aborts = new Map<string, AbortController>();       // uid → AbortController of the provider call in flight, for clearUser to pull

class CoachError extends Error {
  declare code: string;
  constructor(code: string, message?: string) { super(message); this.code = code; }
}
export { CoachError };

/**
 * Clamp a free-text note/refine message to the admin's configured `maxMessageLen` (issue #267).
 * The one place this is enforced — `routes.ts` only applies a generous sanity ceiling before a
 * string reaches here, and `payload.ts`'s own bound exists purely so a caller that skips this
 * module (coach-local.ts's in-process pipeline) still has a limit. Exported so the clamp itself
 * is directly testable without walking the whole enqueue → execute pipeline.
 */
export function clampMessage(text: unknown) {
  if (!text) return null;
  const max = cfgStore.load().maxMessageLen || 1000;
  return String(text).slice(0, max);
}

/**
 * Enqueue a job. Throws CoachError with a code the routes layer maps to an HTTP status:
 * `off`, `busy`, `cap`, `consent`.
 */
export async function enqueue(uid: string, opts: JobOpts) {
  if (!cfgStore.isEnabled() || !cfgStore.isConnected()) throw new CoachError('off', 'the Coach is not set up on this instance');
  const seq = forgetSeq.get(uid) || 0;
  const S = await readState(uid);
  if (!cfgStore.isEnabled() || !cfgStore.isConnected()) throw new CoachError('off', 'the Coach is not set up on this instance');
  if (inflight.has(uid)) throw new CoachError('busy', 'the Coach is already thinking about your training');
  if ((forgetSeq.get(uid) || 0) !== seq) throw new CoachError('consent', 'Coach consent is required');
  // Consent is enforced here, server-side, not by the screen that collects it: a UI-only gate
  // is not a gate (FR-08/13).
  if (!S?.coach?.consent?.agreedAt) throw new CoachError('consent', 'the Coach needs your go-ahead first');

  // Whose account pays. In instance mode the credential binds to the first profile that spends
  // it and every other profile is refused outright — not warned. A warning would move the
  // decision onto whoever clicks past it, and the decision is about spending somebody else's
  // personal subscription.
  const cred = cfgStore.credentialFor(uid);
  if (!cred.ok) {
    if (cred.reason === 'shared-account') throw new CoachError('shared', cred.message);
    throw new CoachError('off', 'this profile has no provider account connected');
  }
  // The privilege drop is what keeps a provider runtime out of ./data. If it cannot be
  // performed, there is no job — see canDropPrivileges for why this is not a warning either.
  // A provider that spawns nothing has no process to drop, and is not refused for it.
  // Asked before the bind below: a job refused here spends nothing, so it must not bind.
  const refusal = privilegeRefusal(adapterFor(cfgStore.load().provider));
  if (refusal) throw new CoachError('unprivileged', refusal);

  // The caps, before the bind for the same reason: a job refused for the day spends nothing.
  const caps: Partial<cfgStore.CoachConfig['caps']> = cfgStore.load().caps || {};
  const { used, limit } = capState(uid);
  if (limit > 0 && used >= limit) throw new CoachError('cap', 'daily limit reached');
  if ((caps.instanceDaily ?? 0) > 0 && instanceUsedToday() >= (caps.instanceDaily ?? 0)) throw new CoachError('cap', 'this instance has reached its daily limit');

  // Spending is what binds: a personal credential (setup token, OAuth) belongs to the first
  // profile that runs a job on it from here on; an API key binds to nobody and is shared.
  cfgStore.bindInstanceCredential(uid);

  const o = opts as JobOpts & { focus?: { entry?: unknown; reason?: unknown } };
  const job: Job = {
    id: crypto.randomBytes(8).toString('hex'),
    uid,
    forgetSeq: forgetSeq.get(uid) || 0,
    kind: opts.kind,                                  // 'create' | 'review' | 'debrief' | 'ask' | 'adapt'
    trigger: opts.trigger || 'manual',                // 'manual' | 'scheduled'
    workoutId: opts.workoutId ? String(opts.workoutId).slice(0, 40) : null,
    intake: opts.intake || null,
    note: clampMessage(opts.note),
    refine: clampMessage(opts.refine),
    // A question's running session, sent by the app (the server never holds `active`). Kept on
    // the in-memory job only, never in the user's file; the payload builder bounds it.
    today: (opts.kind === 'ask' || opts.kind === 'adapt') && opts.today && typeof opts.today === 'object' ? opts.today : null,
    // Library routines the app found for a question (core/routine-library.js cleanHits bounds them).
    routines: opts.kind === 'ask' && Array.isArray(opts.routines) ? opts.routines.slice(0, 8) : null,
    // An adapt job's exercise and reason, and the session it belongs to (so the app can tell a
    // proposal for this workout from one for a workout that has ended).
    focus: o.kind === 'adapt' && o.focus && typeof o.focus === 'object' ? { entry: o.focus.entry, reason: o.focus.reason } : null,
    activeId: opts.kind === 'adapt' && typeof opts.activeId === 'string' ? opts.activeId.slice(0, 64) : null,
    state: 'queued',
    startedAt: Date.now()
  };
  // The write comes first: if it throws, nothing is left held for a job that was never queued.
  patchUser(uid, { current: { id: job.id, kind: job.kind, state: 'queued', startedAt: job.startedAt } });
  inflight.add(uid);
  // Counted at enqueue, not at completion: the cap exists to bound what one profile can spend
  // of the owner's provider account, and queueing twenty jobs spends it whether or not the
  // twentieth ever finishes.
  bumpDaily(uid);
  bumpInstanceDaily();
  queue.push(job);
  pump();
  return { id: job.id };
}

function pump() {
  while (running < MAX_CONCURRENT && queue.length) {
    const job = queue.shift();
    if (!job) break;
    running++;
    execute(job)
      .catch(e => { console.error('coach job crashed', job.id, e); finish(job, { outcome: 'failed', errorClass: 'internal' }); })
      .catch(e => console.error('coach finish failed', job.id, e)) // a failed bookkeeping write must not become an unhandled rejection
      .finally(() => {
        running--;
        if ((forgetSeq.get(job.uid) || 0) === job.forgetSeq) inflight.delete(job.uid);
        pump();
      });
  }
}

/* Why an answer was rejected, for the admin card. "Couldn't use" with no reason left people
   guessing whether the model, the key or the app was at fault. The validator's own lines say
   which rule broke; quoted values are cut out, because they can carry a routine name or other
   words from the person's plan, and the instance log carries outcomes, not content (FR-12/42). */
export function whyUnusable(errors: unknown) {
  if (!Array.isArray(errors) || !errors.length) return null;
  return errors.slice(0, 3).map(e => String(e).replace(/"[^"]*"/g, '"…"')).join('; ').slice(0, 300);
}

function finish(job: Job, result: JobResult) {
  // One short line for the person, one detailed line for whoever runs the box. The class is
  // what the app translates; `message` is the same thing in words, for a client that does not
  // know the class yet and for the admin card. `detail` is the provider's own (redacted by the
  // pipeline) account of what it refused, and it never leaves the server: it names models,
  // plans and endpoints, which is the owner's business and not a lifter's.
  const message = result.outcome === 'failed' ? userMessageFor(result.errorClass ?? '', result.detail ?? undefined) : null;
  if (result.outcome === 'failed' && result.errorClass !== 'forgotten') {
    console.warn(`coach job ${job.id} (${job.kind}) failed [${result.errorClass || 'internal'}]${result.detail ? ': ' + result.detail : ''}`);
  }
  cfgStore.logJob({
    at: new Date().toISOString(), uid: job.uid, kind: job.kind, trigger: job.trigger,
    outcome: result.outcome, errorClass: result.errorClass || null,
    ms: Date.now() - job.startedAt, detail: result.detail || null, message
  });
  // Forgotten while it ran: the record is gone and stays gone, and nobody is notified. The
  // job still ran and still spent, which is why the instance log above keeps its line.
  if ((forgetSeq.get(job.uid) || 0) !== job.forgetSeq) return;
  const rec = readUser(job.uid);
  const history: HistoryRow[] = [...(rec.history || []), {
    id: job.id, kind: job.kind, trigger: job.trigger, outcome: result.outcome,
    errorClass: result.errorClass || null, at: Date.now(),
    // The short line lives beside the class, so the chat can say something specific even when
    // the client has no translated line for a class it has not seen before.
    ...(message ? { message } : {}),
    // "Nothing to change" is an answer with a reason attached, and throwing the reason away
    // leaves the user with a job that finished and nothing to show for it. It lives here, in
    // the profile's own file — deliberately not in `detail`, which goes to the instance log
    // the admin card renders, and which carries counts and outcomes only (FR-12/42).
    ...(result.reading ? { reading: String(result.reading).slice(0, 4000) } : {})
  }].slice(-HISTORY_MAX);
  writeUser(job.uid, {
    ...rec,
    current: null,
    pending: result.pending !== undefined ? result.pending : rec.pending,
    history
  });
  if (result.outcome === 'ready' && onProposal) {
    try { onProposal(job.uid, result.pending, job); } catch (e) { console.error('coach notify failed', e); }
  }
}

// Set by server.js so a finished job can raise a push notification without this module
// importing the web-push plumbing (and dragging it into every test that touches the queue).
type ProposalHook = (uid: string, pending: Pending | null | undefined, job: Job) => void;
let onProposal: ProposalHook | null = null;
export function setProposalHook(fn: ProposalHook | null) { onProposal = fn; }

/* ---------- execution ---------- */

async function execute(job: Job) {
  patchUser(job.uid, { current: { id: job.id, kind: job.kind, state: 'running', startedAt: job.startedAt } });

  const S = await readState(job.uid);
  if ((forgetSeq.get(job.uid) || 0) !== job.forgetSeq) return finish(job, { outcome: 'failed', errorClass: 'consent' });
  if (!S) return finish(job, { outcome: 'failed', errorClass: 'nostate' });
  // Checked again here, not only at enqueue: a job can wait behind two others, and consent
  // withdrawn or the Coach switched off in the meantime means no payload leaves for it.
  if (!S.coach?.consent?.agreedAt) return finish(job, { outcome: 'failed', errorClass: 'consent' });
  if (!cfgStore.isEnabled()) return finish(job, { outcome: 'failed', errorClass: 'off' });

  const cfg = cfgStore.load();
  const adapter = adapterFor(cfg.provider);
  if (!adapter) return finish(job, { outcome: 'failed', errorClass: 'off' });
  // The gate again, for the provider this job actually runs on: enqueue asked about the one
  // configured then, and a job that waited behind two others would otherwise spawn without the
  // drop if the admin had switched from an HTTPS provider to a runtime-backed one meanwhile.
  const refusal = privilegeRefusal(adapter);
  if (refusal) return finish(job, { outcome: 'failed', errorClass: 'unprivileged', detail: refusal });

  if (job.kind === 'debrief' && !payloadLib.findWorkout(S, job.workoutId)) {
    return finish(job, { outcome: 'failed', errorClass: 'noworkout' });
  }

  const pendingCreate = job.refine ? readUser(job.uid).pending : null;
  // Web research: a chat question, with the owner allowing it, a provider that has a search tool,
  // and the person having switched it on for themselves.
  const useWeb = job.kind === 'ask' && !!cfg.web && !!cfgStore.providerMeta(cfg).web && S.coach?.web === true;
  const cohort = job.kind === 'review' || job.kind === 'debrief' ? await cohortForPayload(job.uid) : null;
  if ((forgetSeq.get(job.uid) || 0) !== job.forgetSeq) return finish(job, { outcome: 'failed', errorClass: 'consent' });
  const payload = payloadLib.build(S, {
    handle: handleFor(job.uid),
    kind: job.kind,
    intake: job.intake,
    note: job.note,
    refine: job.refine,
    previous: pendingCreate?.bundle || null,
    workoutId: job.workoutId,
    today: job.today,
    focus: job.focus,
    routines: job.routines,
    web: useWeb,
    // The room's medians ride along on a review or a debrief when the admin allows it and
    // this person opted in; null otherwise, and the payload then carries no `cohort` at all.
    cohort
  });
  // The payload is paid for with the instance's key, and it is built from state the client
  // wrote. The builder bounds each field; a payload that is still bigger than any real training
  // history makes is refused here, before a provider is called, rather than sent and billed.
  const size = JSON.stringify(payload).length;
  if (size > payloadLib.MAX_PAYLOAD_CHARS) {
    return finish(job, { outcome: 'failed', errorClass: 'toolarge', detail: `payload of ${Math.round(size / 1000)}k characters` });
  }

  // An HTTPS provider has no child process, so no directory for one to live in either.
  const jobDir = adapter.spawns === false ? null : fs.mkdtempSync(path.join(os.tmpdir(), 'coach-'));
  const env = cfgStore.jobEnv(jobDir || os.tmpdir(), cfgStore.credentialFor(job.uid));
  const ctl = new AbortController();
  aborts.set(job.uid, ctl);
  try {
    const ids = jobDir && unprivilegedIds();
    if (ids) shareJobDir(jobDir, ids);

    const attempt = await runPipeline({
      adapter, cfg, kind: job.kind, payload, model: cfgStore.modelFor(cfg), timeoutMs: TIMEOUT_MS,
      // The HTTP adapters take the fetch and the abort signal they are given; the runtime
      // adapters ignore both.
      invokeOpts: { jobDir: jobDir ?? undefined, env, fetch: fetchFor(TIMEOUT_MS), signal: ctl.signal, maxTokens: cfg.maxOutputTokens, ...(useWeb ? { web: true } : {}) }
    });
    if (attempt.ok === false) {
      // Cancelled by a forget, not failed by the provider: the log must not blame the job budget.
      const errorClass = ctl.signal.aborted ? 'forgotten' : attempt.errorClass;
      return finish(job, { outcome: 'failed', errorClass, detail: attempt.detail || whyUnusable(attempt.errors) });
    }
    if (attempt.nochange) {
      return finish(job, { outcome: 'nochange', pending: null, detail: null, reading: attempt.reading });
    }
    // A question whose answer is a plan or a change-set (core/ask-actions.js) waits as that kind.
    const kind = attempt.kind || job.kind;
    const pending: Pending = {
      id: job.id,
      kind,
      createdAt: Date.now(),
      expiresAt: Date.now() + PENDING_DAYS * 86400000,
      planHash: hashPlan(payloadLib.canonicalPlan(S)),
      iteration: job.refine ? (pendingCreate?.iteration || 1) + 1 : 1,
      // Nobody asked for a scheduled one, so nobody is watching for it.
      ...(job.trigger === 'scheduled' ? { trigger: 'scheduled' } : {}),
      // A debrief names the session it read, so the card can show it after the fact.
      ...(job.kind === 'debrief' ? { workout: payloadLib.workoutMeta(S, job.workoutId) } : {}),
      ...(kind === 'ask' || kind === 'adapt' ? { prev: waitingProposal(readUser(job.uid).pending) } : {}),
      ...(kind !== job.kind ? { from: job.kind } : {}),
      ...(job.kind === 'adapt' ? { activeId: job.activeId, focus: payload.focus } : {}),
      ...(isRecord(attempt.result) ? attempt.result : {})
    };
    return finish(job, { outcome: 'ready', pending });
  } finally {
    if (aborts.get(job.uid) === ctl) aborts.delete(job.uid);
    if (jobDir) removeJobDir(jobDir, unprivilegedIds());
  }
}

/* ---------- decisions ---------- */

/** The client has applied (or discarded) the pending proposal. Record it and clear. */
export function resolvePending(uid: string, { accepted = [], rejected = [], dismissed = false }: { accepted?: unknown[]; rejected?: unknown[]; dismissed?: boolean } = {}) {
  const rec = readUser(uid);
  if (!rec.pending) return { ok: true };
  const history: HistoryRow[] = [...(rec.history || []), {
    id: rec.pending.id, kind: rec.pending.kind,
    outcome: dismissed ? 'dismissed' : 'applied',
    accepted: accepted.length, rejected: rejected.length, at: Date.now()
  }].slice(-HISTORY_MAX);
  // A read answer gives back the proposal it was asked beside (core/pending.js).
  const back = rec.pending.kind === 'ask' || rec.pending.kind === 'adapt' ? waitingProposal(rec.pending.prev) : null;
  writeUser(uid, { ...rec, pending: back, history });
  return { ok: true };
}


/* ---------- admin test + boot recovery ---------- */

/** A2's "Test the Coach": the real adapter, a trivial round-trip, no user data anywhere near it. */
/* Give the unprivileged `coach` user its job directory without locking this process out of it.
 *
 * The obvious move is chown(jobDir, coach) — and it breaks the spawn outright. libuv chdir()s
 * into cwd BEFORE it drops to the child's uid, so the parent still has to be able to enter the
 * directory it just gave away; mkdtemp creates 0700, and a container started with `drop: [ALL]`
 * has no CAP_DAC_OVERRIDE for root to ignore that with. The child never starts and node reports
 * EACCES, which the Agent SDK renders as "the native binary failed to launch … does not match
 * this system's libc" — a guess, and a misleading one.
 *
 * So the directory stays owned by this process and `coach` reaches it through the group: 0770
 * with the coach gid. The child can write, the parent can still chdir and still clean up
 * afterwards, and nobody else on the container can read it. chmod before chown, while this
 * process is still the owner — CAP_FOWNER is not in the capability set either.
 */
function shareJobDir(jobDir: string, ids: { uid: number; gid: number }) {
  fs.chmodSync(jobDir, 0o770);
  fs.chownSync(jobDir, process.getuid ? process.getuid() : 0, ids.gid);
}

/* Remove a job directory whose contents belong to somebody else.
 *
 * The child writes as `coach` and its own directories come out 0700/0755 coach-owned — this
 * process cannot unlink inside them without CAP_DAC_OVERRIDE, which is the same capability the
 * handover above is written to avoid needing. Left to `fs.rmSync` it throws EACCES from a
 * `finally`, turning a completed run into a failed one.
 *
 * So the child's user clears its own files, and this process removes the directory it still
 * owns. Best effort throughout: a leaked temp directory is a worse outcome than a failed job
 * only in the sense that it is not one.
 */
function removeJobDir(jobDir: string, ids: { uid: number; gid: number } | null) {
  if (ids) {
    try {
      const mine = fs.readdirSync(jobDir).map(n => path.join(jobDir, n));
      // argv array, no shell — the same rule the provider spawn follows, and these paths are
      // this module's own mkdtemp output rather than anything a user chose.
      if (mine.length) spawnSync('/bin/rm', ['-rf', ...mine], { uid: ids.uid, gid: ids.gid, stdio: 'ignore' });
    } catch { /* fall through: the removal below is still worth attempting */ }
  }
  try { fs.rmSync(jobDir, { recursive: true, force: true }); } catch { /* leaked, not fatal */ }
}

export async function testRun() {
  const cfg = cfgStore.load();
  const adapter = adapterFor(cfg.provider);
  if (!adapter) return { ok: false, error: 'no provider configured' };
  // The same gate as enqueue: this spawns the runtime a job would, and without the drop the
  // child runs as this process and can read ./data.
  const refusal = privilegeRefusal(adapter);
  if (refusal) return { ok: false, error: refusal };
  const jobDir = adapter.spawns === false ? null : fs.mkdtempSync(path.join(os.tmpdir(), 'coach-test-'));
  try {
    // No user asked for this, so there is no profile whose account is being spent. In instance
    // mode that is the bound profile's credential — the one the round-trip is meant to prove —
    // and in per-profile mode it is nobody's, which is the honest answer: an admin cannot test
    // a credential that belongs to a profile.
    const env = cfgStore.jobEnv(jobDir || os.tmpdir(), cfgStore.credentialFor(cfgStore.boundUidFor(cfg) ?? ''));
    const ids = jobDir && unprivilegedIds();
    if (ids) shareJobDir(jobDir, ids);
    const check = await adapter.check(cfg, env);
    if (!check.ok) return { ok: false, error: check.error || 'the provider runtime could not be run' };
    const r = await adapter.invoke({
      cfg, jobDir: jobDir ?? undefined, env, model: cfgStore.modelFor(cfg), timeoutMs: 90000, fetch: fetchFor(90000),
      prompt: 'Reply with exactly this JSON object and nothing else: {"coach_contract":1,"ok":true}'
    });
    if (r.timedOut) return { ok: false, version: check.version, error: 'the provider did not answer in time' };
    if (r.code !== 0) {
      const err = (r.stderr || r.text || '').trim();
      return { ok: false, version: check.version, error: err.slice(0, 300) || 'the provider runtime exited with an error' };
    }
    const parsed = extractJSON(r.text);
    if (parsed.error || !(parsed.value && typeof parsed.value === 'object' && 'ok' in parsed.value && parsed.value.ok)) {
      return { ok: false, version: check.version, error: 'the provider answered, but not in the expected shape' };
    }
    return { ok: true, version: check.version };
  } finally {
    if (jobDir) removeJobDir(jobDir, unprivilegedIds());
  }
}

/**
 * A job that was running when the process died is not coming back. Say so plainly and let the
 * user retry, rather than leaving a spinner that never resolves or silently re-running work
 * that may already have cost them a provider call.
 */
export function recoverOnBoot() {
  let n = 0;
  try {
    const ids = documents
      ? documents.ids('coach-user')
      : fs.readdirSync(COACH_DIR).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
    for (const uid of ids) {
      const rec = readUser(uid);
      if (!rec.current) continue;
      writeUser(uid, {
        ...rec, current: null,
        history: [...(rec.history || []), { id: rec.current.id, kind: rec.current.kind, outcome: 'failed', errorClass: 'restart', at: Date.now() }].slice(-HISTORY_MAX)
      });
      n++;
    }
  } catch { /* no coach dir yet */ }
  if (n) console.log(`coach: cleared ${n} job(s) interrupted by restart`);
  return n;
}
