import { exerciseNameFor } from '../lib/exercise-name.ts'
import { EXIDX } from '../lib/exercises.ts'
import { countsWarmups } from '../lib/history.ts'
import { streakInfo } from '../lib/streak.ts'
import { speedUnitOf } from '../lib/speed.ts'
import { workoutMediaOf } from '../lib/media-refs.ts'
import { makeCanvas } from '../lib/share-image.ts'
import { CARD_FONT } from '../lib/workout-card.ts'
import {
  shareCardModel,
  sharePalette,
  customPalette,
  shownElements,
  shadeFor,
  SHARE_TEMPLATES,
  SHARE_LOOKS,
  SHARE_FORMAT_IDS,
  SHARE_BG_PRESETS,
  SHARE_INK_PRESETS,
  SHARE_HI_PRESETS,
  type ShareFormat,
  type ShareLook,
  type ShareTemplate,
} from '../lib/share-card.ts'
import type { AppState, MediaRef, Workout } from '../lib/domain-types.ts'

export type Preference = {
  template: ShareTemplate
  format: ShareFormat
  look: ShareLook
  bg: string
  ink: string
  hi: string
}
export type ElementId = keyof ReturnType<typeof shownElements>
export type WorkoutPhoto = { key: string; file: MediaRef | NonNullable<MediaRef['poster']>; ref: MediaRef }
export type Photo = Awaited<ReturnType<typeof decodePhoto>> & { key: string }

// The template, size and look last used, per device. A sticker person keeps making stickers.
const PREF = 'og_share_workout'
// A colour pick: a preset's id or a custom #rrggbb (customPalette in lib/share-card.js).
const colorPick = (v: unknown, presets: readonly string[]) =>
  typeof v === 'string' && (presets.includes(v) || /^#[0-9a-f]{6}$/i.test(v)) ? v : 'auto'
export function readSharePref(): Preference {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PREF) || '{}')
    if (v && typeof v === 'object') {
      return {
        template: SHARE_TEMPLATES.find((template) => 'template' in v && v.template === template) ?? 'classic',
        format: SHARE_FORMAT_IDS.find((format) => 'format' in v && v.format === format) ?? 'story',
        look: SHARE_LOOKS.find((look) => 'look' in v && v.look === look) ?? 'dark',
        bg: colorPick('bg' in v ? v.bg : undefined, SHARE_BG_PRESETS),
        ink: colorPick('ink' in v ? v.ink : undefined, SHARE_INK_PRESETS),
        hi: colorPick('hi' in v ? v.hi : undefined, SHARE_HI_PRESETS),
      }
    }
  } catch {
    /* Use the defaults when local preferences are unavailable. */
  }
  return { template: 'classic', format: 'story', look: 'dark', bg: 'auto', ink: 'auto', hi: 'auto' }
}

/** The card's colours: the look's, with the sheet's own picks on top. */
export const paletteOf = (pref: Preference, acc: string) =>
  customPalette(
    sharePalette(pref.template, pref.look, acc),
    { template: pref.template, bg: pref.bg, ink: pref.ink, hi: pref.hi },
    acc,
  )
export function writePref(p: Preference) {
  try {
    localStorage.setItem(PREF, JSON.stringify(p))
  } catch {
    /* not remembered then */
  }
}

/** The element switches as the profile keeps them: a list of the ones turned off, and the muscle
 *  map's own older switch (shareMap) still honoured. */
export function hiddenOf(S: Pick<AppState, 'shareHide' | 'shareMap'>) {
  const hide = Array.isArray(S.shareHide) ? S.shareHide.filter((x) => typeof x === 'string') : []
  return S.shareMap === false ? [...new Set([...hide, 'map'])] : hide
}

const MAX_EDGE = 2400
// A file or blob as something a canvas can paint, its long edge cut to MAX_EDGE (a 48 MP photo
// would otherwise sit in memory at full size), turned upright by its EXIF on the way in.
export async function decodePhoto(blob: Blob) {
  let bmp: ImageBitmap | HTMLImageElement | null = null
  try {
    bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  } catch {
    bmp = null
  }
  if (!bmp) {
    bmp = await new Promise<HTMLImageElement>((resolve, reject) => {
      const url = URL.createObjectURL(blob)
      const img = new Image()
      img.onload = () => {
        URL.revokeObjectURL(url)
        resolve(img)
      }
      img.onerror = () => {
        URL.revokeObjectURL(url)
        reject(new Error('decode'))
      }
      img.src = url
    })
  }
  const w = bmp.width || ('naturalWidth' in bmp ? bmp.naturalWidth : 0)
  const h = bmp.height || ('naturalHeight' in bmp ? bmp.naturalHeight : 0)
  if (!w || !h) throw new Error('decode')
  const s = Math.min(1, MAX_EDGE / Math.max(w, h))
  let image: CanvasImageSource = bmp
  let width = w
  let height = h
  if (s < 1) {
    width = Math.round(w * s)
    height = Math.round(h * s)
    const c = makeCanvas(width, height, CARD_FONT)
    if (c) {
      c.ctx.drawImage(bmp, 0, 0, width, height)
      image = c.canvas
      if ('close' in bmp) bmp.close()
    }
  }
  // How dark the lower half is decides how much the shade under the type darkens it.
  let shade = 0.7
  const probe = makeCanvas(24, 24, CARD_FONT)
  if (probe) {
    try {
      probe.ctx.drawImage(image, 0, height * 0.5, width, height * 0.5, 0, 0, 24, 24)
      shade = shadeFor(probe.ctx.getImageData(0, 0, 24, 24).data)
    } catch {
      /* a tainted canvas cannot happen with a local blob, but never fail on it */
    }
  }
  return { image, width, height, shade }
}

// The pictures on this workout that can go behind the card: its photos, and the poster of a
// video. Only the owner's own files: catalogue media is not on a workout record.
export function workoutPhotos(w: Workout): WorkoutPhoto[] {
  return workoutMediaOf(w)
    .map((m) =>
      m.kind === 'image'
        ? { key: m.hash, file: m, ref: m }
        : m.poster?.hash
          ? { key: m.poster.hash, file: m.poster, ref: m }
          : null,
    )
    .filter((p) => p !== null)
}

export function modelOf(w: Workout, S: AppState, day: string) {
  return shareCardModel(w, {
    unit: S.unit,
    warmups: countsWarmups(S),
    streak: streakInfo(S, day).current,
    state: S,
    speedUnit: speedUnitOf(S),
    nameOf: (e) => {
      const exercise = e.id ? EXIDX[e.id] : undefined
      const legacyName = 'n' in e && typeof e.n === 'string' ? e.n : undefined
      return exercise ? exerciseNameFor(exercise) : legacyName || e.id || ''
    },
  })
}

export const elementsOf = (model: ReturnType<typeof modelOf>): [ElementId, string, boolean][] => [
  ['title', 'Title', !!model.title],
  ['date', 'Date', !!model.date],
  ['duration', 'Duration', model.stats.some((s) => s.id === 'duration')],
  ['volume', 'Volume', true],
  ['sets', 'Sets', true],
  ['prs', 'PRs', true],
  ['exercises', 'Exercises', model.lifts.length > 0],
  ['map', 'Muscle map', !!model.levels],
  ['streak', 'Streak', model.streak > 0],
  ['logo', 'Logo', true],
]
