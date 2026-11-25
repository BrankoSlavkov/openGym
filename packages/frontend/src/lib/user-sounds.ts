/* Sounds of one's own (Settings → Sound, v1.4.5): a few short clips a person added, each usable
 * for a sound slot instead of the built-in ones (lib/rest-sounds.js).
 *
 *   S.sounds = [{ id, name, m }]   m: a MediaRef of kind 'audio' (lib/sound-ingest.js wrote it)
 *   S.restSound                    the end of a rest: a built-in id, or 'u:<id>' for one's own
 *   S.holdSound                    the end of a timed hold: the same, absent = as the rest
 *
 * The files live like every other photo or video of the profile: in the device's media store,
 * and signed in on the server (api/media.js, which keeps state.sounds[].m), so every device of
 * the account gets them. An app from before does not know 'u:…' and plays the chime instead
 * (restSoundOf), so nothing breaks on an older phone.
 *
 * What the timer plays is a "tone": a built-in id, or 'u:<sha-256>' naming the file itself, which
 * lib/sound.ts finds in the media store.
 *
 * A sound for each kind of rest (#165, v1.4.5): the rest after a warm-up, between working sets,
 * between the rounds of a superset and into the next exercise can each end with a sound of its
 * own, so a pocket says what comes next. S.restSoundByKind = { warmup, work, superset, exercise },
 * each a built-in id or 'u:<id>', only the kinds given one; the rest follow S.restSound. It syncs
 * as one settings field, the device that changed it last wins. An older app ignores it.
 */
import { normalizeMediaRef } from './media-refs.ts'
import { restSoundOf, REST_SOUNDS } from './rest-sounds.ts'
import type { AppState, MediaRef, RestSoundByKind, SoundId } from './domain-types.ts'

export const SOUNDS_MAX = 8
const NAME_MAX = 40

/** A kind of rest that may end with a sound of its own. */
export type RestKind = keyof RestSoundByKind
/** The two slots a sound plays in: the end of a rest, the end of a timed hold. */
export type SoundSlot = 'rest' | 'hold'
/** A sound of one's own as it may be used. */
export interface OwnSound {
  id: string
  name: string
  m: MediaRef
}
/** The profile fields read here. */
export type SoundSource =
  | Pick<AppState, 'sounds' | 'restSound' | 'holdSound' | 'classicChime' | 'restSoundByKind'>
  | null
  | undefined

export const REST_KINDS: RestKind[] = ['warmup', 'work', 'superset', 'exercise']
const SLOT_KEY = { rest: 'restSound', hold: 'holdSound' } as const
const TONE_RE = /^u:[0-9a-f]{64}$/
const isRestKind = (v: unknown): v is RestKind => (REST_KINDS as unknown[]).includes(v)
const isBuiltin = (v: unknown): v is string => typeof v === 'string' && Object.hasOwn(REST_SOUNDS, v)

const cleanName = (n: unknown): string =>
  String(n ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX)

/** The profile's own sounds as they may be used: each with a usable WAV ref, ids unique, at most SOUNDS_MAX. */
// A voice clip (lib/voice-clips.js) lives in the same list, marked with the moment it is for
// (`voice`): it is not a sound for a slot, and never offered to the community library.
type LooseSound = { id?: unknown; name?: unknown; m?: unknown; voice?: unknown } | null
const isVoiceClip = (e: LooseSound): boolean => !!e && typeof e === 'object' && typeof e.voice === 'string' && !!e.voice

export function soundsOf(S?: Pick<AppState, 'sounds'> | null | undefined): OwnSound[] {
  const out: OwnSound[] = []
  const seen = new Set<string>()
  const list: unknown[] = Array.isArray(S?.sounds) ? S.sounds : []
  for (const raw of list) {
    // An entry as another device or a backup wrote it: checked field by field.
    const e = raw as LooseSound
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !e.id || seen.has(e.id) || isVoiceClip(e)) continue
    const m = normalizeMediaRef(e.m)
    if (!m || m.kind !== 'audio') continue
    seen.add(e.id)
    out.push({ id: e.id, name: cleanName(e.name) || 'Sound', m })
    if (out.length >= SOUNDS_MAX) break
  }
  return out
}

/** A file name as a sound's name: no extension, underscores and dashes as spaces. */
export const nameFromFile = (name: unknown): string =>
  cleanName(
    String(name || '')
      .replace(/\.[a-z0-9]{2,4}$/i, '')
      .replace(/[_-]+/g, ' '),
  ) || 'Sound'

/** Adds a sound to a store draft; returns its id, or null when the list is full. */
export function addSound(
  s: AppState,
  { name, m }: { name?: unknown; m: MediaRef },
  id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
): string | null {
  const list = Array.isArray(s.sounds) ? s.sounds : []
  if (soundsOf(s).length >= SOUNDS_MAX) return null
  s.sounds = [...list, { id, name: cleanName(name) || 'Sound', m }]
  return id
}

/** Takes a sound out of a store draft; a slot that used it goes back to the chime. */
export function removeSound(s: AppState, id: string): void {
  s.sounds = (Array.isArray(s.sounds) ? s.sounds : []).filter((e) => e?.id !== id)
  for (const k of Object.values(SLOT_KEY)) if (s[k] === 'u:' + id) s[k] = k === 'restSound' ? 'chime' : undefined
  if (s.holdSound === undefined) delete s.holdSound
  // A kind of rest that used it goes back to following the rest's sound.
  if (s.restSoundByKind && typeof s.restSoundByKind === 'object') {
    const left = Object.fromEntries(Object.entries(s.restSoundByKind).filter(([, v]) => v !== 'u:' + id))
    if (Object.keys(left).length) s.restSoundByKind = left
    else delete s.restSoundByKind
  }
  // A reminder that rang with it goes back to the default.
  // Not a field this app names (AppState keeps it as an unknown key): read with care.
  const reminderSounds = s.reminderSounds
  if (reminderSounds && typeof reminderSounds === 'object') {
    const left = Object.fromEntries(
      Object.entries(reminderSounds).filter(
        ([, v]: [string, unknown]) => !(v && typeof v === 'object' && 'tone' in v && v.tone === 'u:' + id),
      ),
    )
    if (Object.keys(left).length) s.reminderSounds = left
    else delete s.reminderSounds
  }
}

/** What a slot is set to: a built-in id or 'u:<id>' (a hold without its own follows the rest). */
export function slotChoice(S: SoundSource, slot: SoundSlot | string = 'rest'): SoundId {
  const key = slot === 'hold' ? SLOT_KEY.hold : SLOT_KEY.rest
  const raw = S?.[key]
  if (typeof raw === 'string' && raw.startsWith('u:') && soundsOf(S).some((e) => 'u:' + e.id === raw)) return raw
  if (slot === 'hold' && (raw == null || raw === '')) return slotChoice(S, 'rest')
  if (slot === 'hold' && isBuiltin(raw)) return raw
  return restSoundOf(S)
}

/** Sets a slot on a store draft: a built-in id or 'u:<id>'. The rest keeps the old classic switch right. */
export function setSlot(s: AppState, slot: SoundSlot | string, value: SoundId): void {
  if (slot === 'hold') {
    s.holdSound = value
    return
  }
  s.restSound = value
  s.classicChime = value === 'classic'
}

/** The sound of one's own a slot plays, or null for a built-in one. */
export function slotSound(S: SoundSource, slot: SoundSlot | string = 'rest'): OwnSound | null {
  const c = slotChoice(S, slot)
  return c.startsWith('u:') ? soundsOf(S).find((e) => 'u:' + e.id === c) || null : null
}

/** The sound a kind of rest was given: a built-in id or 'u:<id>', or null to follow the rest's. */
export function kindChoice(S: SoundSource, kind: unknown): SoundId | null {
  if (!isRestKind(kind)) return null
  const map = S?.restSoundByKind
  const raw: unknown = map && typeof map === 'object' && !Array.isArray(map) ? map[kind] : null
  if (typeof raw !== 'string' || !raw) return null
  if (raw.startsWith('u:')) return soundsOf(S).some((e) => 'u:' + e.id === raw) ? raw : null
  return isBuiltin(raw) ? raw : null
}

/** Gives a kind of rest its own sound on a store draft; null takes it back to the rest's. */
export function setKindSound(s: AppState, kind: unknown, value?: SoundId | null | undefined): void {
  if (!isRestKind(kind)) return
  const map: RestSoundByKind = { ...(s.restSoundByKind && typeof s.restSoundByKind === 'object' ? s.restSoundByKind : {}) }
  if (value == null || value === '') delete map[kind]
  else map[kind] = value
  if (Object.keys(map).length) s.restSoundByKind = map
  else delete s.restSoundByKind
}

/** What the timer plays for a slot: a built-in id, or 'u:<sha-256>' for one's own. A rest of a
 *  known `kind` plays that kind's own sound when it was given one. */
export function toneFor(S: SoundSource, slot: SoundSlot | string = 'rest', kind: RestKind | string | null = null): string {
  if (slot === 'rest' && kind) {
    const c = kindChoice(S, kind)
    if (c && c.startsWith('u:')) {
      const own = soundsOf(S).find((e) => 'u:' + e.id === c)
      if (own) return 'u:' + own.m.hash
    } else if (c) return c
  }
  const own = slotSound(S, slot)
  return own ? 'u:' + own.m.hash : slotChoice(S, slot)
}

export const isUserTone = (tone: unknown): tone is string => typeof tone === 'string' && TONE_RE.test(tone)
