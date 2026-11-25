// Merge one exercise into another (#656, thanks @dbanno): an import from FitNotes or Strong left
// "Bench Press (Barbell)" as a custom exercise next to the catalogue's barbell bench press, and the
// history belongs on the catalogue one.
//
// Everything that names the exercise moves to the target:
//   - every logged entry (with its sets, notes, set videos and the workout's records list), in
//     every saved workout; each workout touched is stamped as edited, so a sync keeps this version
//   - routine slots (their sets, rest, warm-ups and progression come along) and their backups
//   - a programme's per-exercise targets (`t` keys `exId` and `rid:exId`)
//   - the kept working weight (the better of the two), the standing note (both, joined), the
//     aliases (both, plus the source's own name, so a search for it still finds the target), the
//     favourite star, and the per-exercise settings the target has none of yet: bar weight, plate
//     loading, what a dumbbell weight means, the machine's stack, its own weight unit
//   - Structural Balance's role overrides that picked it
// Then the source goes: a custom exercise is removed (its photo or video moves to the target when
// the target is your own exercise and has none). A catalogue exercise cannot be removed, so it is
// hidden instead (lib/exercises.js allExercises leaves it out) and searching its name finds the
// target through the alias.
//
// `S.exMerged` records each merge, `{ [sourceId]: { into, _ts } }`, stamped per key like the other
// settings maps (sync-merge.ts STAMPED_MAPS). It is how the merge stays a merge on every copy:
// a workout another device logged against the source before it heard of the merge is moved over
// when the two copies meet (sync-merge.ts mergeStates → applyExerciseMerges), and the MCP bridge
// reads it the same way (mcp/src/state.js). Undo clears the record (`into: null`, stamped) and puts
// everything back as it was.
import { stampWorkout } from './sync-merge.ts'
import { betterWeight, isCustomEx, EXIDX } from './exercises.ts'
import { exerciseMuscleSnapshot } from './muscles.ts'
import { exerciseAliases, normalizeAliases } from './exercise-aliases.ts'
import { NOTE_MAX } from './history.ts'
import type { AppState, Exercise, ExerciseMergeRecord, Programme, Routine, Workout, WorkoutEntry } from './domain-types.ts'

const isMap = (v: unknown): boolean => !!v && typeof v === 'object' && !Array.isArray(v)
const list = <T>(v?: readonly T[] | null | undefined): readonly T[] => (Array.isArray(v) ? v : [])
const clone = <T>(v: T): T => {
  if (v === undefined) return v
  const copy: T = JSON.parse(JSON.stringify(v))
  return copy
}

// Per-exercise settings maps: the target keeps its own, the source's moves only where it has none.
const MOVE_MAPS = ['barWeights', 'loadKind', 'dbLoad', 'stackWeights', 'exUnit'] as const
// What an Undo puts back whole.
const RESTORE = [
  'routines',
  'programmes',
  'customEx',
  'exWeights',
  'exNotes',
  'exAliases',
  'exShownName',
  'favEx',
  'balanceOverrides',
  ...MOVE_MAPS,
] as const

type RestoreField = typeof RESTORE[number]
type BeforeMerge = Pick<AppState, RestoreField> & { workouts: readonly Workout[]; exMerged: ExerciseMergeRecord | null }
interface MergeUndo {
  fromId: string
  toId: string
  before: BeforeMerge
}

function copyField<K extends RestoreField>(to: Pick<AppState, K>, from: Pick<AppState, K>, key: K) {
  if (from[key] === undefined) delete to[key]
  else to[key] = clone(from[key])
}

/** Where `id` went, following merges of merges; `id` itself when it was never merged. */
export function mergedInto(S: Pick<AppState, 'exMerged'> | null | undefined, id: string) {
  const m = S?.exMerged && isMap(S.exMerged) ? S.exMerged : {}
  let cur = id
  for (let i = 0; i < 16; i++) {
    const into = m[cur]?.into
    if (!into || into === id) return cur
    cur = into
  }
  return cur
}

/** The ids merged away (catalogue exercises among them are hidden from the lists). */
export function mergedAway(S?: Pick<AppState, 'exMerged'> | null | undefined) {
  const m = S?.exMerged && isMap(S.exMerged) ? S.exMerged : null
  if (!m) return null
  const out = new Set<string>()
  for (const [k, v] of Object.entries(m)) if (v && v.into) out.add(k)
  return out.size ? out : null
}

const exOf = (S: AppState | null | undefined, id: string) => list(S?.customEx).find((c) => c?.id === id) || EXIDX[id] || null
const entryHas = (w: Workout | null | undefined, id: string) => list(w?.entries).some((e) => e?.id === id)
const routineHas = (r: Routine | null | undefined, id: string) => list(r?.ex).some((c) => c?.id === id || list(c?.subs).includes(id))
const programmeHas = (p: Programme | null | undefined, id: string) =>
  list(p?.weeks).some((wk) => wk?.t && isMap(wk.t) && Object.keys(wk.t).some((k) => k === id || k.endsWith(':' + id)))

/**
 * What a merge of `fromId` into `toId` would move, for the confirm sheet: counts of workouts,
 * logged sets, routines and programmes, and whether a note or aliases come along.
 */
export function mergePreview(S: AppState | null | undefined, fromId: string, toId: string | null) {
  const workouts = list(S?.workouts).filter((w) => entryHas(w, fromId))
  const sets = workouts.reduce(
    (n, w) =>
      n +
      list(w.entries)
        .filter((e) => e?.id === fromId)
        .reduce((m, e) => m + list(e.sets).filter((s) => s?.done).length, 0),
    0,
  )
  return {
    workouts: workouts.length,
    sets,
    routines: list(S?.routines).filter((r) => routineHas(r, fromId)).length,
    programmes: Object.values(S?.programmes && isMap(S.programmes) ? S.programmes : {}).filter((p) => programmeHas(p, fromId)).length,
    note: !!(S?.exNotes?.[fromId] || '').trim(),
    custom: list(S?.customEx).some((c) => c?.id === fromId),
    same: fromId === toId,
  }
}

/** Why a merge cannot happen, or null when it can. */
export function mergeBlocked(S: AppState | null | undefined, fromId: string, toId: string) {
  if (!fromId || !toId || fromId === toId) return 'Pick a different exercise.'
  if (mergedInto(S, toId) === fromId) return 'Pick a different exercise.'
  if (!exOf(S, toId)) return 'Pick a different exercise.'
  if (list(S?.active?.entries).some((e) => e?.id === fromId)) return 'Finish your current workout first'
  return null
}

// The entry's history snapshot follows the target: a custom target's own muscles and name, none
// for a catalogue one (the catalogue answers for it).
function retarget(e: WorkoutEntry, toId: string, toEx: Exercise | null) {
  e.id = toId
  if (toEx && isCustomEx(toEx)) {
    const snap = exerciseMuscleSnapshot(toEx)
    if (Object.keys(snap).length) e.muscleSnapshot = snap
    else delete e.muscleSnapshot
    if (toEx.n) e.n = toEx.n
  } else {
    delete e.muscleSnapshot
    delete e.n
  }
}

/**
 * Every place in `S` that still names `fromId`, moved to `toId`. With `stamp`, each workout it
 * changes is stamped as edited at `now` (an edit made here, which a sync must keep); without, it
 * is a merged copy being brought in line (applyExerciseMerges). Returns the ids of the workouts
 * it changed. Mutates `S`.
 */
function redirect(S: AppState, fromId: string, toId: string, { stamp = false, now = Date.now() } = {}) {
  const toEx = exOf(S, toId)
  const changed: string[] = []
  for (const w of list(S.workouts)) {
    if (!entryHas(w, fromId)) continue
    for (const e of list(w.entries)) if (e?.id === fromId) retarget(e, toId, toEx)
    if (Array.isArray(w.prs) && w.prs.includes(fromId))
      w.prs = [...new Set(w.prs.map((id) => (id === fromId ? toId : id)))]
    if (stamp) stampWorkout(w, now)
    changed.push(w.id != null ? w.id : `${w.d}|${w.start}`)
  }
  for (const r of list(S.routines)) {
    if (!routineHas(r, fromId)) continue
    r.ex = list(r.ex).map((c) => {
      if (!c) return c
      const next = c.id === fromId ? { ...c, id: toId } : { ...c }
      if (Array.isArray(next.subs)) {
        const subs = [...new Set(next.subs.map((id) => (id === fromId ? toId : id)))].filter((id) => id !== next.id)
        if (subs.length) next.subs = subs
        else delete next.subs
        // A backup's own plan (#978) follows it to its new id, unless the target has one already.
        if (isMap(next.subCfg)) {
          const cfg = { ...next.subCfg }
          if (cfg[fromId] && !cfg[toId]) cfg[toId] = cfg[fromId]
          delete cfg[fromId]
          for (const k of Object.keys(cfg)) if (!subs.includes(k)) delete cfg[k]
          if (Object.keys(cfg).length) next.subCfg = cfg
          else delete next.subCfg
        }
      }
      return next
    })
  }
  if (S.programmes && isMap(S.programmes)) {
    for (const [pid, p] of Object.entries(S.programmes)) {
      if (!programmeHas(p, fromId)) continue
      const np = clone(p)
      for (const wk of list(np.weeks)) {
        if (!wk?.t || !isMap(wk.t)) continue
        const t: NonNullable<typeof wk.t> = {}
        for (const [k, v] of Object.entries(wk.t)) {
          const nk = k === fromId ? toId : k.endsWith(':' + fromId) ? k.slice(0, -fromId.length) + toId : k
          if (!(nk in t) || nk === k) t[nk] = v
        }
        wk.t = t
      }
      S.programmes = { ...S.programmes, [pid]: np }
    }
  }
  return changed
}

/**
 * Merges `fromId` into `toId` in `S` (a store draft) at `now`. Returns `{ undo }`: what Undo needs
 * to put it all back (the touched workouts as they were, and the fields replaced whole). Throws
 * with mergeBlocked's reason when it cannot happen.
 */
export function mergeExercise(S: AppState, fromId: string, toId: string, { now = Date.now(), names = [] }: { now?: number; names?: readonly string[] } = {}): { undo: MergeUndo } {
  const blocked = mergeBlocked(S, fromId, toId)
  if (blocked) throw new Error(blocked)
  const fromEx = exOf(S, fromId),
    toEx = exOf(S, toId)
  const before: BeforeMerge = {
    workouts: clone(list(S.workouts).filter((w) => entryHas(w, fromId))),
    exMerged: clone(S.exMerged?.[fromId] || null),
  }
  for (const field of RESTORE) copyField(before, S, field)

  redirect(S, fromId, toId, { stamp: true, now })

  // The kept working weight: the better of the two (lighter on an assistance machine).
  const ew = isMap(S.exWeights) ? { ...S.exWeights } : {}
  const sourceWeight = ew[fromId]
  if (sourceWeight) {
    const a = Number(sourceWeight.w) || 0,
      b = Number(ew[toId]?.w) || 0
    if (!b || (a && betterWeight(toId, a, b) === a && a !== b)) ew[toId] = { ...sourceWeight }
    delete ew[fromId]
    S.exWeights = ew
  }
  // The standing note: both, the target's first.
  if (S.exNotes && isMap(S.exNotes) && (S.exNotes[fromId] || '').trim()) {
    const notes = { ...S.exNotes }
    const joined = [notes[toId], notes[fromId]].map((x) => (x || '').trim()).filter(Boolean)
    notes[toId] = [...new Set(joined)].join('\n').slice(0, NOTE_MAX)
    delete notes[fromId]
    S.exNotes = notes
  }
  // Aliases: the target's, the source's, and the source's own names, so searching for it lands here.
  {
    const al = isMap(S.exAliases) ? { ...S.exAliases } : {}
    const ownNames = [fromEx?.n, ...names].filter((n): n is string => typeof n === 'string' && !!n.trim())
    const next = normalizeAliases([
      ...exerciseAliases(toEx || { id: toId }, al),
      ...(fromEx ? exerciseAliases(fromEx, al) : []),
      ...ownNames,
    ]).filter((n) => n.toLocaleLowerCase() !== String(toEx?.n || '').toLocaleLowerCase())
    if (next.length) al[toId] = next
    delete al[fromId]
    S.exAliases = al
  }
  // The favourite star moves with it.
  if (Array.isArray(S.favEx) && S.favEx.includes(fromId))
    S.favEx = [...new Set(S.favEx.map((id) => (id === fromId ? toId : id)))]
  // Per-exercise settings: the target keeps its own.
  for (const f of MOVE_MAPS) {
    const map = S[f]
    if (!map || !isMap(map) || !(fromId in map)) continue
    const m = { ...map }
    const source = m[fromId]
    if (!(toId in m) && source != null)
      m[toId] = typeof source === 'object' && isMap(source) && source._ts != null ? { ...source, _ts: now } : source
    delete m[fromId]
    Object.assign(S, { [f]: m })
  }
  if (S.balanceOverrides && isMap(S.balanceOverrides)) {
    let touched = false
    const m: NonNullable<AppState['balanceOverrides']> = {}
    for (const [k, v] of Object.entries(S.balanceOverrides)) {
      if (isMap(v) && v.id === fromId) {
        m[k] = { ...v, id: toId, _ts: now }
        touched = true
      } else m[k] = v
    }
    if (touched) S.balanceOverrides = m
  }
  // The source itself: a custom exercise goes (its picture to an own target that has none).
  if (Array.isArray(S.customEx) && S.customEx.some((c) => c?.id === fromId)) {
    const src = S.customEx.find((c) => c.id === fromId)
    S.customEx = S.customEx
      .filter((c) => c?.id !== fromId)
      .map((c) => (c.id === toId && src?.media && !c.media ? { ...c, media: src.media } : c))
  }
  S.exMerged = { ...(isMap(S.exMerged) ? S.exMerged : {}), [fromId]: { into: toId, _ts: now } }
  return { undo: { fromId, toId, before } }
}

/**
 * Puts a merge back (its Undo): the workouts it touched as they were (stamped again, so a sync
 * keeps them), every field it replaced, and its record cleared with a stamp of its own.
 */
export function undoMerge(S: AppState, undo?: MergeUndo | null | undefined, { now = Date.now() } = {}) {
  if (!undo?.before) return
  const { before, fromId } = undo
  for (const field of RESTORE) copyField(S, before, field)
  const keyOf = (w?: Workout | null | undefined) => (w?.id != null ? w.id : `${w?.d}|${w?.start}`)
  const back = new Map(list(before.workouts).map((w) => [keyOf(w), w]))
  S.workouts = list(S.workouts).map((w) => {
    const old = back.get(keyOf(w))
    if (!old) return w
    const restored = clone(old)
    stampWorkout(restored, now)
    return restored
  })
  S.exMerged = { ...(isMap(S.exMerged) ? S.exMerged : {}), [fromId]: { into: null, _ts: now } }
}

/**
 * Brings a copy in line with the merges it records: anything that still names a merged-away
 * exercise (a workout another device logged before it heard of the merge, a routine from an
 * older backup) is moved to where that exercise went. Nothing is stamped: this is the same merge,
 * met again. Returns how many workouts it moved. Mutates `S`.
 */
export function applyExerciseMerges(S: AppState) {
  const away = mergedAway(S)
  if (!away) return 0
  let n = 0
  for (const fromId of away) {
    const toId = mergedInto(S, fromId)
    if (!toId || toId === fromId) continue
    n += redirect(S, fromId, toId).length
    if (Array.isArray(S.customEx) && S.customEx.some((c) => c?.id === fromId)) S.customEx = S.customEx.filter((c) => c?.id !== fromId)
  }
  return n
}
