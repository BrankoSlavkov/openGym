// What the custom exercise form saves (issue #11), framework-free (migration-plan.md B6; was inside
// CustomExSheet.tsx): the muscles it opens with, the checks before a save, and the write itself.
import { EXIDX, allExercises } from '../../../lib/exercises.ts'
import { uid } from '../../../lib/format.ts'
import { normalizeMediaRef, cleanUrl } from '../../../lib/media-refs.ts'
import { syncMedia } from '../../../lib/media-sync.ts'
import { normalizeAliases } from '../../../lib/exercise-aliases.ts'
import { muscleGroupsOf, hasExplicitMuscleMetadata, inMuscleOrder, MUSCLE_MODEL } from '../../../lib/muscles.ts'
import type { CustomExercise, Exercise, MediaRef } from '../../../lib/domain-types.ts'
import { S, toast, update } from '../shared/store.ts'

// Saved before the 1.4.5 split (#638, no `mv: 2`): "Lats & upper back" was one muscle, so it opens
// as both. A plain "Shoulders" stays as it is, a chip of its own until it is swapped for a head.
function fromLegacy(existing: CustomExercise | null | undefined, list: string[]) {
  const legacy = !!existing && existing.mv !== MUSCLE_MODEL
  return legacy ? [...new Set(list.flatMap((m) => (m === 'upper-back' ? ['lats', 'upper-back'] : [m])))] : list
}

/** The primary muscle groups the form opens with. */
export function seedPrimaries(existing: CustomExercise | null | undefined): string[] {
  if (existing && Array.isArray(existing.primaries) && existing.primaries.length)
    return fromLegacy(existing, [...existing.primaries])
  if (existing?.bp === 'cardio') return ['cardiovascular system']
  const norm = hasExplicitMuscleMetadata(existing || {}) ? muscleGroupsOf(existing || {}) : []
  return norm[0] ? [norm[0]] : []
}

/** The additional muscle groups the form opens with. */
export function seedSecondaries(existing: CustomExercise | null | undefined): string[] {
  if (existing && Array.isArray(existing.primaries) && existing.primaries.length)
    return fromLegacy(existing, [...(existing.secondaries || [])])
  const norm = hasExplicitMuscleMetadata(existing || {}) ? muscleGroupsOf(existing || {}) : []
  return norm.slice(1)
}

/** Everything the form holds when Save is tapped. */
export interface CustomExDraft {
  n: string
  aliases: string
  bp: string
  eq: string
  kit: string[]
  desc: string
  media: MediaRef | null
  mediaTouched: boolean
  url: string
  primaries: string[]
  secondaries: string[]
  /** Every primary chip tapped, in order: the user's own order decides the target. */
  primaryTaps: string[]
}

const stop = (msg: string) => {
  toast(msg)
  return false as const
}

/** Checks and saves the form; false when a check stopped it (with a toast), else the saved exercise
 * (null if the registry does not have it yet). */
export function saveCustomEx(existing: CustomExercise | null | undefined, d: CustomExDraft): Exercise | null | false {
  const name = d.n.trim()
  if (!name) return stop('Give it a name')
  if (!d.bp) return stop('Pick a body part')
  if (!d.eq) return stop('Pick equipment')
  // An exercise kept under its own name is not a duplicate, even when the catalogue has one
  // spelled the same: only a new or changed name is checked.
  const renamed =
    !existing ||
    name.toLowerCase() !==
      String(existing.n || '')
        .trim()
        .toLowerCase()
  const dup =
    renamed && allExercises(S()).find((e) => e.n.toLowerCase() === name.toLowerCase() && e.id !== existing?.id)
  if (dup) return stop(`“${dup.n}” already exists`)
  const desc = d.desc.trim().slice(0, 1000)
  // An empty field removes the link; anything else has to be a web address.
  const link = d.url.trim() ? cleanUrl(d.url) : null
  if (d.url.trim() && !link) return stop('That link is not a web address')
  // An edit that did not touch the media writes back what the exercise had, byte for byte.
  const keepMedia = !!existing && !d.mediaTouched
  const ref = keepMedia ? null : normalizeMediaRef(d.media)
  // Stored in the map's order, not the order the chips were tapped in.
  const prim = d.bp === 'cardio' ? ['cardiovascular system'] : inMuscleOrder(d.primaries)
  const sm = inMuscleOrder(d.secondaries.filter((m) => !prim.includes(m)))
  const groups = [...prim, ...sm]
  // The one-word target is the primary tapped first; an edit keeps the exercise's target as long as
  // that muscle is still a primary. The sorted list is the last resort.
  const tg =
    existing?.tg && prim.includes(existing.tg)
      ? existing.tg
      : d.primaryTaps.find((m) => prim.includes(m)) || prim[0] || ''
  const extra = (c: CustomExercise) => {
    c.aliases = normalizeAliases(d.aliases)
    if (d.kit.length) c.kit = d.kit
    else delete c.kit
    if (!keepMedia) {
      if (ref) c.media = ref
      else delete c.media
    }
    if (link) c.url = link
    else delete c.url
  }
  const fields = { n: name, bp: d.bp, desc, tg, sm, muscleGroups: groups, primaries: prim, secondaries: sm, eq: d.eq }
  let id = existing?.id
  if (existing)
    update((s) => {
      const c = (s.customEx || []).find((x) => x.id === id)
      if (c) {
        Object.assign(c, fields, { mv: MUSCLE_MODEL })
        extra(c)
      }
    })
  else {
    const newId = 'c' + uid()
    id = newId
    update((s) => {
      const c: CustomExercise = { id: newId, ...fields, custom: true, mv: MUSCLE_MODEL }
      extra(c)
      ;(s.customEx = s.customEx || []).push(c)
    })
  }
  // The file goes to the server now rather than after the state's own debounce.
  if (ref) void syncMedia({ force: true })
  toast(existing ? 'Saved' : `“${name}” created`)
  return (id ? EXIDX[id] : undefined) ?? null
}
