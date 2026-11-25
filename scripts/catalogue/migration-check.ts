#!/usr/bin/env node
// No-data-loss check for a catalogue change, run by the maintainer against COPIES of real user data:
//
//   node scripts/catalogue/migration-check.ts <old-tree> <state.json>...
//
// <old-tree> is a checkout of the previous release (frontend/src inside). For every state file it
// loads the old and the new catalogue code side by side and compares, for every exercise id the
// state mentions anywhere: that the new catalogue still knows it, that its name, body part,
// equipment and target did not change meaning, and that the numbers people see (best weight,
// estimated 1RM, muscle volume per workout) come out identical. Nothing is written.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { AppState } from '../../packages/shared/src/domain/state.ts'
import type { Exercise } from '../../packages/shared/src/domain/exercise.ts'

const NEW = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../packages/frontend/src')
const [oldTree, ...files] = process.argv.slice(2)
if (!oldTree || !files.length) {
  console.error('Usage: node scripts/catalogue/migration-check.ts <old-tree> <state.json>...')
  process.exit(2)
}
const OLD = path.resolve(oldTree, 'frontend/src')
type Profile = AppState & { favourites?: string[]; favs?: string[] }
type Snapshot = {
  ex: {
    EXIDX: Partial<Record<string, Exercise>>
    registerCustom: typeof import('../../packages/frontend/src/lib/exercises.ts').registerCustom
  }
  hist: Pick<typeof import('../../packages/frontend/src/lib/history.ts'), 'bestWeightFor'>
  orm: Pick<typeof import('../../packages/frontend/src/lib/onerm.ts'), 'best1RM'>
  mus: Partial<Pick<typeof import('../../packages/frontend/src/lib/muscles.ts'), 'muscleWeightsOf'>>
}
async function load(root: string): Promise<Snapshot> {
  const url = (name: string) => {
    const base = path.join(root, 'lib', name)
    return pathToFileURL(fs.existsSync(base + '.ts') ? base + '.ts' : base + '.js').href
  }
  return {
    ex: await import(url('exercises')) as Snapshot['ex'],
    hist: await import(url('history')) as Snapshot['hist'],
    orm: await import(url('onerm')) as Snapshot['orm'],
    mus: await import(url('muscles')) as Snapshot['mus'],
  }
}
const o = await load(OLD), n = await load(NEW)

const idsIn = (S: Profile) => {
  const ids = new Set<string>()
  const add = (id: string | undefined) => { if (typeof id === 'string' && id) ids.add(id) }
  ;(S.routines || []).forEach(r => (r?.ex || []).forEach(e => add(e?.id)))
  ;(S.workouts || []).forEach(w => (w?.entries || []).forEach(e => add(e?.id)))
  ;(S.active?.entries || []).forEach(e => add(e?.id))
  ;(S.favourites || S.favs || []).forEach(add)
  Object.keys(S.exWeights || {}).forEach(add)
  Object.keys(S.exNotes || {}).forEach(add)
  return [...ids]
}
const custom = (S: Profile) => new Set((S.customEx || []).map(c => c?.id))
let problems = 0, checked = 0
for (const f of files) {
  const raw: unknown = JSON.parse(fs.readFileSync(f, 'utf8'))
  const state = raw && typeof raw === 'object' && 'state' in raw ? raw.state : raw
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error(`Invalid state document: ${f}`)
  // Accept a persisted profile or a profile wrapper, including optional fields from old versions.
  const S = state as Profile
  const own = custom(S)
  o.ex.registerCustom(S.customEx); n.ex.registerCustom(S.customEx)
  const say = (m: string) => { problems++; console.log(`${path.basename(f)}: ${m}`) }
  for (const id of idsIn(S)) {
    checked++
    const a = o.ex.EXIDX[id], b = n.ex.EXIDX[id]
    if (own.has(id)) continue
    if (a && !b) { say(`${id} "${a.n}" is gone from the new catalogue`); continue }
    if (!a && !b) continue // unknown before and after (a plan from elsewhere): still rendered as unknown
    if (a && b) {
      for (const k of ['n', 'bp', 'eq', 'tg'] as const) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) say(`${id}: ${k} changed ${JSON.stringify(a[k])} -> ${JSON.stringify(b[k])}`)
      const bw = [o.hist.bestWeightFor(S, id), n.hist.bestWeightFor(S, id)]
      if (bw[0] !== bw[1]) say(`${id}: best weight ${bw[0]} -> ${bw[1]}`)
      const rm = [o.orm.best1RM(S, id), n.orm.best1RM(S, id)]
      if (JSON.stringify(rm[0]) !== JSON.stringify(rm[1])) say(`${id}: best 1RM ${JSON.stringify(rm[0])} -> ${JSON.stringify(rm[1])}`)
    }
  }
  for (const w of S.workouts || []) {
    for (const en of w?.entries || []) {
      if (!en.id) continue
      const a = o.mus.muscleWeightsOf ? o.mus.muscleWeightsOf(o.ex.EXIDX[en.id] || en) : null
      const b = n.mus.muscleWeightsOf ? n.mus.muscleWeightsOf(n.ex.EXIDX[en.id] || en) : null
      if (JSON.stringify(a) !== JSON.stringify(b)) say(`workout ${w.id || w.d} ${en.id}: muscle weights differ`)
    }
  }
  console.log(`${path.basename(f)}: ${idsIn(S).length} ids, ${(S.workouts || []).length} workouts checked`)
}
console.log(problems ? `${problems} problem(s)` : `OK: ${checked} references, nothing lost or changed`)
process.exit(problems ? 1 : 0)
