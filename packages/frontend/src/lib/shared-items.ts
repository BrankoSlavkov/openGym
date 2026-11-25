// What the community library shows, offers to share and copies in (docs/dev/SHARED-LIBRARY-API.md).
// Pure: no React, no network. The Community screen asks it which of your own things can be shared
// (ownItems), builds what goes to the server, and merges an import into a store draft
// (applyImport), where the copy gets an `origin` that says who made it and when. A copy is yours:
// it is never changed again by the original, and stays when the original stops being shared.
//
// Idea and first version of sharing custom exercises with everyone on a server: davoloko (#441).
import type { AppState, CopyOrigin, CustomExercise, EquipProfile, MediaRef, StreakIcon } from './domain-types.ts'
import { CUSTOM_MEASUREMENT_UNITS } from './measurements.ts'
import { uid } from './format.ts'
import { normalizeMediaRef } from './media-refs.ts'
import { soundsOf, addSound, SOUNDS_MAX } from './user-sounds.ts'
import { buildPlanBundle, parsePlan, mergePlan } from './plan-share.ts'
import { iconChoice } from './streak-icons.ts'
import { accentValue } from './accent.ts'
import { dayPhotosOf } from './day-photos.ts'

/* The kinds, in the order of the Community tabs. `take` false: browse only (a profile picture is
   someone's face; a progress photo is someone's body). */
const TYPES = [
  { id: 'exercise', label: 'Exercises', one: 'Exercise', icon: 'dumbbell', tint: 'var(--acc)', take: true },
  { id: 'plan', label: 'Plans', one: 'Plan', icon: 'calendar', tint: 'var(--orange)', take: true },
  { id: 'sound', label: 'Sounds', one: 'Sound', icon: 'speaker', tint: 'var(--blue)', take: true },
  { id: 'equipment', label: 'Gyms', one: 'Gym', icon: 'kettlebell', tint: 'var(--purple)', take: true },
  { id: 'tip', label: 'Tips', one: 'Tip', icon: 'lightbulb', tint: 'var(--yellow)', take: true },
  { id: 'look', label: 'Looks', one: 'Look', icon: 'flame', tint: 'var(--pink)', take: true },
  { id: 'measures', label: 'Measurements', one: 'Measurement set', icon: 'ruler', tint: 'var(--teal)', take: true },
  { id: 'photo', label: 'Photos', one: 'Photo', icon: 'image', tint: 'var(--indigo)', take: false, personal: true },
  {
    id: 'progress',
    label: 'Progress',
    one: 'Progress photo',
    icon: 'image',
    tint: 'var(--green)',
    take: false,
    personal: true,
  },
  {
    id: 'formvideo',
    label: 'Form checks',
    one: 'Form check',
    icon: 'camera',
    tint: 'var(--red)',
    take: false,
    personal: true,
  },
]
export const TYPE = Object.fromEntries(TYPES.map((x) => [x.id, x]))
/** The words of each kind: [tab, one]. */
export const typeWords = () => ({
  exercise: ['Exercises', 'Exercise'],
  plan: ['Plans', 'Plan'],
  sound: ['Sounds', 'Sound'],
  equipment: ['Gyms', 'Gym'],
  tip: ['Tips', 'Tip'],
  look: ['Looks', 'Look'],
  measures: ['Measurements', 'Measurement set'],
  photo: ['Photos', 'Photo'],
  progress: ['Progress', 'Progress photo'],
  formvideo: ['Form checks', 'Form check'],
})

/** The tabs this server offers (the profile picture is a switch, not a tab). */
export const browseTypes = (lib?: { types?: readonly string[] | null } | null | undefined) => TYPES.filter((x) => (lib?.types || []).includes(x.id))

const str = (v: unknown, n = 60) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
type Row = Record<string, unknown>
const isMap = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v)
const row = (v: unknown): Row => isMap(v) ? v : {}
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : []
const strings = (v: unknown) => list(v).filter((x): x is string => typeof x === 'string')
const deleted = (v: unknown): boolean => !!row(v).deleted
const sharedOrigin = (v: unknown): CopyOrigin | null => {
  if (!isMap(v) || (v.kind !== 'library' && v.kind !== 'trainer') || typeof v.id !== 'string') return null
  const { kind, id, by, at, sourceId, version, server } = v
  return {
    kind, id,
    ...(typeof by === 'string' ? { by } : {}),
    ...(typeof at === 'number' ? { at } : {}),
    ...(typeof sourceId === 'string' ? { sourceId } : {}),
    ...(typeof version === 'number' ? { version } : {}),
    ...(typeof server === 'string' ? { server } : {}),
  }
}

/** One of your own things that could be shared (ownItems). */
export interface OwnItem {
  src: string
  title: string
  payload: Row
  media?: MediaRef[]
  routines?: number
  exId?: string
}

/* Of each of your own things, what the share sheet lists: `src` names it for the server (so the
   app can say "Shared" without a marker in the synced state), `title` is a starting point you can
   change, `payload` is what goes up. An imported copy is not offered again: it is not yours to
   hand on as your own. */
export function ownItems(S: AppState, type: string): OwnItem[] {
  switch (type) {
    case 'sound':
      return soundsOf(S)
        .filter((x) => !originOf((S.sounds || []).find((e) => e?.id === x.id)))
        .map((x) => ({
          src: 'sound:' + x.id,
          title: x.name,
          payload: { name: x.name, m: x.m },
          media: [x.m],
        }))
    case 'exercise':
      return (Array.isArray(S.customEx) ? S.customEx : [])
        .filter((c) => c && c.id && !deleted(c) && !originOf(c))
        .map((c) => {
          const exercise: CustomExercise & { shared?: unknown } = c
          const { id, _ts, custom: _custom, media, origin: _origin, shared: _shared, ...ex } = exercise
          const m = media ? normalizeMediaRef(media) : null
          // A video that stays on the phone it was filmed with goes nowhere.
          const usable = m && !m.local ? m : null
          return {
            src: 'exercise:' + id,
            title: str(c.n),
            payload: { ex, ...(usable ? { media: usable } : {}) },
            media: usable ? [usable] : [],
          }
        })
    case 'plan': {
      const out = []
      if ((S.routines || []).some((r) => !originOf(r))) {
        try {
          const bundle = buildPlanBundle({ ...S, routines: (S.routines || []).filter((r) => !originOf(r)) }, '')
          out.push({
            src: 'plan:all',
            title: 'My plan',
            payload: { bundle },
            media: bundleMedia(bundle),
            routines: bundle.routines.length,
          })
        } catch {
          /* a unit the plan file cannot carry */
        }
      }
      for (const r of (S.routines || []).filter((r) => r && r.id && !originOf(r))) {
        try {
          const bundle = buildPlanBundle({ ...S, routines: [r], week: {}, programmes: {} }, r.name)
          out.push({
            src: 'plan:r:' + r.id,
            title: str(r.name) || 'Routine',
            payload: { bundle },
            media: bundleMedia(bundle),
            routines: 1,
          })
        } catch {
          /* as above */
        }
      }
      return out
    }
    case 'equipment':
      return (Array.isArray(S.equipProfiles) ? S.equipProfiles : [])
        .filter((p) => p && p.id && !originOf(p))
        .map((p) => {
          const gym: EquipProfile & { shared?: unknown } = p
          const { id, _ts, _f, origin: _origin, shared: _shared, ...profile } = gym
          return { src: 'equipment:' + id, title: str(p.name) || 'My gym', payload: { name: str(p.name), profile } }
        })
    case 'tip':
      return Object.entries(isMap(S.exNotes) ? S.exNotes : {})
        .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && !!entry[1].trim())
        .map(([exId, text]) => ({
          src: 'tip:' + exId,
          exId,
          title: '',
          payload: { exId, text: text.trim().slice(0, 500) },
        }))
    case 'look': {
      const flame = iconChoice(S, 'flame'),
        freeze = iconChoice(S, 'freeze')
      const accent = accentValue(S)
      const payload = { ...(flame ? { flame } : {}), ...(freeze ? { freeze } : {}), ...(accent ? { accent } : {}) }
      return Object.keys(payload).length ? [{ src: 'look:current', title: 'My look', payload }] : []
    }
    case 'measures': {
      const fields = (Array.isArray(S.customMeasurements) ? S.customMeasurements : [])
        .filter((c) => c && c.name)
        .map((c) => ({ name: str(c.name, 40), unit: c.unit || 'cm' }))
      return fields.length
        ? [{ src: 'measures:all', title: 'My measurement fields', payload: { fields: fields.slice(0, 20) } }]
        : []
    }
    case 'progress':
      return dayPhotosOf(S)
        .slice(-30)
        .reverse()
        .map((p) => ({ src: 'progress:' + p.hash, title: p.d, payload: { media: [p.m], caption: '' }, media: [p.m] }))
    case 'photo': {
      const out = []
      for (const w of (S.workouts || []).slice(-60).reverse())
        for (const m of Array.isArray(w?.media) ? w.media : []) {
          const r = normalizeMediaRef(m)
          if (r && !r.local && r.kind !== 'audio')
            out.push({
              src: 'photo:' + r.hash,
              title: str(w.name) || w.d || '',
              payload: { media: [r], caption: '' },
              media: [r],
            })
        }
      return out.slice(0, 40)
    }
    case 'formvideo': {
      const out = []
      for (const w of (S.workouts || []).slice(-60).reverse())
        for (const e of Array.isArray(w?.entries) ? w.entries : [])
          for (const st of Array.isArray(e?.sets) ? e.sets : []) {
            for (const m of Array.isArray(st?.media) ? st.media : []) {
              const r = normalizeMediaRef(m)
              if (r && !r.local && r.kind === 'video')
                out.push({
                  src: 'formvideo:' + r.hash,
                  title: w.d || '',
                  payload: { media: [r], exId: String(e.id || ''), caption: '' },
                  media: [r],
                })
            }
          }
      return out.slice(0, 40)
    }
  }
  return []
}

function bundleMedia(bundle: ReturnType<typeof buildPlanBundle>) {
  const out = []
  for (const c of bundle?.customEx || []) {
    const m = normalizeMediaRef(row(c).media)
    if (m && !m.local) out.push(m)
  }
  return out
}

/** Whether this profile already holds a copy of a shared item (a tip lives in a note, so never). */
interface LibraryVersion { type?: unknown; id?: unknown; version?: unknown }
function copyOf(S?: AppState | null | undefined, item?: LibraryVersion | null | undefined) {
  const id = item?.id
  if (typeof id !== 'string' || !id || !S || typeof item?.type !== 'string') return null
  const lists: Record<string, readonly { origin?: CopyOrigin }[] | undefined> = {
    sound: S.sounds,
    exercise: S.customEx,
    plan: S.routines,
    equipment: S.equipProfiles,
    measures: S.customMeasurements,
  }
  const items = lists[item.type]
  const match = Array.isArray(items)
    ? items.find((x: { origin?: CopyOrigin } | null) => x && !deleted(x) && x.origin?.id === id)
    : null
  return sharedOrigin(match?.origin)
}
export const hasCopy = (S?: AppState | null | undefined, item?: LibraryVersion | null | undefined) => !!copyOf(S, item)
/** A copy of an older version than the one shared now. */
export const newerThanCopy = (S?: AppState | null | undefined, item?: LibraryVersion | null | undefined) => {
  const c = copyOf(S, item)
  return !!c && (c.version || 1) < (Number(item?.version) || 1)
}

// A copy of this very version already: a newer version comes in as another copy.
const sameCopy = (x: { origin?: CopyOrigin } | null | undefined, origin: CopyOrigin) =>
  x?.origin?.id === origin.id && (x.origin.version || 1) >= (origin.version || 1)

/** The `origin` a library copy carries, or null. */
export const originOf = (x: unknown) => {
  const origin = sharedOrigin(row(x).origin)
  return origin?.kind === 'library' ? origin : null
}

/** "From Anna, taken 5 Nov" for a copy. */
export function originLine(origin: CopyOrigin | null | undefined, fmtDate: (time: number) => string) {
  if (!origin) return ''
  const by = origin.by || 'someone who left'
  return origin.at ? `From ${by}, taken ${fmtDate(origin.at)}` : `From ${by}`
}

/**
 * Merges an import answer (POST /api/shared/{id}/import) into a store draft. Returns a short
 * sentence for the toast, or throws an Error with a message for the person.
 */
export function applyImport(s: AppState, res: unknown, { exId }: { exId?: string } = {}) {
  const answer = row(res)
  const type = answer.type
  const p = row(answer.payload)
  const origin = sharedOrigin(answer.origin)
  if (!origin) throw new Error('That did not work. Try again in a moment.')
  switch (type) {
    case 'sound': {
      const m = normalizeMediaRef(p.m)
      if (!m || m.kind !== 'audio') throw new Error('That sound did not come through.')
      if ((s.sounds || []).some((e) => sameCopy(e, origin))) return 'You have that one already.'
      if (soundsOf(s).length >= SOUNDS_MAX) throw new Error(`You have ${SOUNDS_MAX} sounds already. Remove one first.`)
      const id = addSound(s, { name: p.name, m })
      const e = s.sounds?.find((x) => x.id === id)
      if (e) e.origin = origin
      return 'Got it. It is in Settings, Sound now.'
    }
    case 'exercise': {
      if ((s.customEx || []).some((c) => !deleted(c) && sameCopy(c, origin))) return 'You have that one already.'
      const ex = row(p.ex)
      const m = p.media ? normalizeMediaRef(p.media) : null
      const c: CustomExercise = {
        ...ex,
        id: 'c' + uid(),
        n: str(ex.n, 100) || 'Exercise',
        bp: typeof ex.bp === 'string' ? ex.bp : '',
        eq: typeof ex.eq === 'string' ? ex.eq : '',
        custom: true,
        origin,
      }
      if (m) c.media = m
      ;(s.customEx = s.customEx || []).push(c)
      return 'Got it. It is with your exercises now.'
    }
    case 'plan': {
      const bundle = parsePlan(p.bundle, s.unit == null ? 'kg' : s.unit)
      const before = new Set((s.routines || []).map((r) => r.id))
      const beforeEx = new Set((s.customEx || []).map((c) => c.id))
      mergePlan(s, bundle, { schedule: false })
      for (const r of s.routines || []) if (!before.has(r.id)) r.origin = origin
      for (const c of s.customEx || []) if (!beforeEx.has(c.id)) c.origin = origin
      return 'Got it. The routines are in your plan now.'
    }
    case 'equipment': {
      const prof = row(p.profile)
      const profile: EquipProfile = {
        ...prof,
        id: uid(),
        name: str(p.name || prof.name) || 'Gym',
        equipment: strings(prof.equipment),
        origin,
      }
      ;(s.equipProfiles = s.equipProfiles || []).push(profile)
      return 'Got it. The gym is in Settings, Equipment now.'
    }
    case 'tip': {
      const id = exId || p.exId
      if (typeof id !== 'string' || !id || typeof p.text !== 'string') throw new Error('That tip did not come through.')
      s.exNotes = isMap(s.exNotes) ? { ...s.exNotes } : {}
      const mine = (s.exNotes[id] || '').trim()
      s.exNotes[id] = mine ? (mine.includes(p.text) ? mine : mine + '\n' + p.text) : p.text
      return 'Got it. It is in your note for this exercise.'
    }
    case 'look': {
      for (const kind of ['flame', 'freeze'] as const) {
        const x = p[kind]
        if (!isMap(x) || typeof x.v !== 'string') continue
        const k = /^[A-Za-z][A-Za-z0-9]*$/.test(x.v) ? 'icon' : 'emoji'
        const next: StreakIcon = { k, v: x.v, ...(typeof x.c === 'string' ? { c: x.c } : {}) }
        // Only what this app knows how to draw: anything else stays as it was.
        if (iconChoice({ [kind === 'flame' ? 'flameIcon' : 'freezeIcon']: next }, kind))
          s[kind === 'flame' ? 'flameIcon' : 'freezeIcon'] = next
      }
      if (typeof p.accent === 'string') {
        if (/^#[0-9a-f]{6}$/i.test(p.accent)) {
          s.accent = 'custom'
          s.accentCustom = p.accent.toLowerCase()
        } else if (/^[a-z]{3,12}$/.test(p.accent) && accentValue({ accent: p.accent }) === p.accent) s.accent = p.accent
      }
      return 'Got it. Wearing it now.'
    }
    case 'measures': {
      s.customMeasurements = Array.isArray(s.customMeasurements) ? s.customMeasurements : []
      let n = 0
      for (const f of list(p.fields).filter(isMap)) {
        const name = str(f.name, 60)
        if (!name || s.customMeasurements.some((c) => (c.name || '').toLowerCase() === name.toLowerCase())) continue
        const unit = CUSTOM_MEASUREMENT_UNITS.find(unit => unit === f.unit) ?? 'cm'
        s.customMeasurements.push({ id: uid(), name, enabled: true, unit, origin })
        n++
      }
      return n ? `Got it. ${n} new fields in Measurements.` : 'You have all of these already.'
    }
  }
  throw new Error('This kind of item cannot be taken.')
}

/** The media refs an import answer brings, to fetch into the device's own store. */
export function importedRefs(res: unknown) {
  const out: (MediaRef | NonNullable<MediaRef['poster']>)[] = []
  const walk = (v: unknown, d: number) => {
    if (!v || typeof v !== 'object' || d > 10) return
    if (Array.isArray(v)) {
      v.forEach((x) => walk(x, d + 1))
      return
    }
    const r = isMap(v) && typeof v.hash === 'string' && typeof v.mime === 'string' ? normalizeMediaRef(v) : null
    if (r) {
      out.push(r)
      if (r.poster) out.push({ ...r.poster })
      return
    }
    Object.values(v).forEach((x) => walk(x, d + 1))
  }
  walk(row(res).payload, 0)
  return out
}

/** The words a list card says under its title. */
export function cardLine(item: { type?: unknown; payload?: unknown; summary?: unknown }) {
  const p = row(item.payload)
  switch (item.type) {
    case 'plan': {
      const summary = row(item.summary).routines
      const n = Array.isArray(summary) ? summary.length : list(row(p.bundle).routines).length
      return n === 1 ? '1 routine' : `${n} routines`
    }
    case 'tip':
      return typeof p.exName === 'string' ? p.exName : ''
    case 'measures':
      return list(p.fields)
        .map(f => row(f).name)
        .slice(0, 4)
        .join(', ')
    case 'exercise':
      return [row(p.ex).bp, row(p.ex).eq]
        .filter(Boolean)
        .join(' · ')
    case 'sound': {
      const duration = row(p.m).dur
      return typeof duration === 'number' && duration ? `${(Math.round(duration * 10) / 10).toLocaleString()} s` : ''
    }
    case 'equipment': {
      const n = list(row(p.profile).equipment).length
      return n ? `${n} pieces of kit` : ''
    }
  }
  return ''
}

/** "by Anna" plus the date, the line every item carries. */
export const bylineOf = (item: { by?: { name?: string } | null; at?: number; createdAt?: number } | null | undefined, fmtDate: (time: number) => string) =>
  `by ${item?.by?.name || 'someone who left'} · ${fmtDate(item?.at || item?.createdAt || 0)}`
