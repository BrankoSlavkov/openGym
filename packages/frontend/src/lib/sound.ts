// WebAudio beeps + haptics (ported from the vanilla app). `enabled` gates sound.
//
// iOS needs three things a desktop browser does not (#152, "flash but no beep"):
//  1. The ring/silent switch mutes Web Audio. WebKit gives a page whose only audio is Web Audio
//     the Ambient category, and Ambient obeys the switch — at a gym the phone is usually on
//     silent, so the timer was mute exactly where it mattered. The only way out is the
//     'playback' audio-session type (iOS 17+), which is exclusive: it pauses whatever else the
//     phone is playing, and WebKit never tells that app it may resume. Hence a setting
//     (setPlayOnSilent), off by default, rather than something done for everyone.
//  2. Locking the screen or switching apps moves a running context to 'interrupted'. WebKit
//     only brings it back by itself if it was running when the interruption began; a context
//     that was suspended comes back suspended, and a suspended context makes no sound. So every
//     tone resumes the context first — allowed without a tap once the context has started
//     inside one.
//  3. A context created outside a tap starts 'suspended' and no timer tick can start it.
//     unlock() runs from the taps that lead to a timer (set check, hold start, turning Sounds
//     on) so the context has started before any tick needs it.
//
// The context is suspended again a second after the last tone: an idle context otherwise keeps
// rendering silence for the rest of the page, and under 'playback' keeps the phone's audio
// session busy. (Suspending does NOT hand the phone back to a paused music app — see 1.)
import { REST_SOUNDS } from './rest-sounds.ts'
import type { RestSoundId } from './rest-sounds.ts'

let audioCtx: AudioContext | null = null
let idleTm: ReturnType<typeof setTimeout> | null = null
let idleAt = 0

// Safari before 14.1 named it with a prefix.
const audioCtor = (): typeof AudioContext => {
  if (window.AudioContext) return window.AudioContext
  const legacy = 'webkitAudioContext' in window ? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext : undefined
  if (!legacy) throw new Error('no Web Audio')
  return legacy
}

const ctxFor = (): AudioContext => {
  if (!audioCtx || audioCtx.state === 'closed') audioCtx = new (audioCtor())()
  return audioCtx
}

const wake = (): AudioContext => {
  const ctx = ctxFor()
  if (ctx.state !== 'running') {
    const p = ctx.resume()
    if (p && p.catch) p.catch(() => {})
  }
  return ctx
}

// Suspend once every scheduled tone is over. A burst schedules several tones in one go; the
// latest end wins, and a tone scheduled while the timer is pending pushes it out.
const sleepAfter = (endSec: number): void => {
  const at = Date.now() + endSec * 1000 + 1000
  if (at <= idleAt && idleTm) return
  idleAt = at
  if (idleTm) clearTimeout(idleTm)
  idleTm = setTimeout(() => {
    idleTm = null
    try {
      if (audioCtx && audioCtx.state === 'running') {
        const p = audioCtx.suspend()
        if (p && p.catch) p.catch(() => {})
      }
    } catch {
      /* */
    }
  }, at - Date.now())
}

// Timbres richer than a sine, as the strengths of the fundamental and its harmonics. `bright`
// (the fundamental plus three falling harmonics) carries over music and through a phone
// speaker's weak low end without a square wave's buzz; `bell` leans on the 3rd and 5th for a
// struck, glassy ring. The browser normalises a periodic wave to a peak of 1, so the gain alone
// decides how loud it gets. Built once per context; a browser without createPeriodicWave gets
// the nearest built-in shape.
export type Timbre = 'bright' | 'bell'
export const TIMBRES: Record<Timbre, number[]> = { bright: [1, 0.6, 0.35, 0.2], bell: [1, 0.25, 0.5, 0.1, 0.3] }
let waves: Partial<Record<Timbre, PeriodicWave>> = {}
let wavesCtx: AudioContext | null = null
const setTimbre = (ctx: AudioContext, o: OscillatorNode, name: Timbre) => {
  if (typeof ctx.createPeriodicWave !== 'function') {
    o.type = 'triangle'
    return
  }
  if (wavesCtx !== ctx) {
    wavesCtx = ctx
    waves = {}
  }
  let wave = waves[name]
  if (!wave) {
    const h = TIMBRES[name]
    wave = ctx.createPeriodicWave(new Float32Array(h.length + 1), new Float32Array([0, ...h]))
    waves[name] = wave
  }
  o.setPeriodicWave(wave)
}

// One tone. The defaults are every beep the app has always made: a sine that reaches 0.35 and
// fades from there at once. `peak`, `hold` (the share of the tone kept at its peak before the
// fade), `timbre` (one of TIMBRES; `bright: true` is the chime's) and `glide` (a frequency the
// tone slides to by its end, for the whistle) exist for the end-of-rest sounds below.
interface ToneShape {
  peak?: number | undefined
  hold?: number | undefined
  bright?: boolean
  timbre?: Timbre | null | undefined
  glide?: number | undefined
}
const tone = (
  freq: number,
  dur: number,
  when: number,
  { peak = 0.35, hold = 0, bright = false, timbre = bright ? 'bright' : null, glide = 0 }: ToneShape = {},
  dest: AudioNode | null = null,
): void => {
  const ctx = wake()
  const o = ctx.createOscillator(),
    g = ctx.createGain()
  o.connect(g)
  g.connect(dest || ctx.destination)
  if (timbre && TIMBRES[timbre]) setTimbre(ctx, o, timbre)
  else o.type = 'sine'
  const t0 = ctx.currentTime + when
  o.frequency.value = freq
  if (glide > 0) {
    o.frequency.setValueAtTime(freq, t0)
    o.frequency.linearRampToValueAtTime(glide, t0 + dur)
  }
  g.gain.setValueAtTime(0.001, t0)
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.02)
  if (hold > 0) g.gain.setValueAtTime(peak, t0 + dur * hold)
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur)
  o.start(t0)
  o.stop(t0 + dur + 0.05)
  sleepAfter(when + dur + 0.05)
}

export function beep(enabled: unknown, freq?: number, dur?: number, when?: number): void {
  if (!enabled) return
  try {
    tone(freq || 880, dur || 0.18, when || 0)
  } catch {
    /* */
  }
}

// A run of beeps queued at once ([freq, dur, when] each, `when` in seconds from now), all through
// one gain node, so the whole run can be called off: the tempo guide (components/Tempo.jsx)
// queues a set's every phase inside the Start tap, where it plays on the audio clock even with
// the screen locked, and Stop takes it back. Answers the function that calls it off.
/** One queued beep: [freq Hz, dur s, when s from now]; a missing value takes the beep's default. */
export type QueuedTone = readonly [freq?: number, dur?: number, when?: number]
export function queueTones(enabled: unknown, notes?: readonly QueuedTone[] | null | undefined): () => void {
  if (!enabled || !Array.isArray(notes) || !notes.length) return () => {}
  try {
    const ctx = wake()
    const bus = ctx.createGain()
    bus.connect(ctx.destination)
    for (const [freq, dur, when] of notes) tone(freq || 880, dur || 0.18, Math.max(0, when || 0), {}, bus)
    return () => {
      try {
        bus.disconnect()
      } catch {
        /* already gone */
      }
    }
  } catch {
    return () => {}
  }
}

// The end of a rest or a hold (store/useUI.js). It used to be three of the beeps above and went
// unheard under music (Discord: "Rest Timer Sound Notification too Quiet"): an exponential fade
// from 0.35 is down to a tenth of that before the tone is half over. So this one
//  - peaks at CHIME_PEAK instead of 0.35. The output clips above 1, and the notes are spaced so
//    that each has stopped before the next starts, so they never add up past the peak;
//  - holds that peak for most of each note instead of fading from the first millisecond;
//  - uses the brighter timbre;
//  - has a shape of its own, high, low, then high and long (E6 B5 E6), that neither the 3-2-1
//    ticks before it (660 Hz), a set tick (1040 Hz) nor the rising finish fanfare has.
// It does not turn other apps down. A web page cannot duck another app's audio: Android only
// grants audio focus to native code, and on iOS the 'playback' session pauses the music (1. above).
//
// Some people preferred the original under music — quieter is not a defect for everyone, e.g.
// headphones at the gym rather than a phone speaker next to a stereo. Settings → "Classic timer
// sound" (S.classicChime) picks between the two without reviving the three separate beep() calls
// this replaced: CLASSIC is the exact same three tones, just driven through the same tone() path
// as the chime below, so both share one gating/try-catch and one sleepAfter bookkeeping.
// Settings → Sound (#306) adds a few more to pick from. Each is notes of [freq, dur, when] (and a
// frequency to glide to, for the whistle) played with one shape: a peak, a hold and a timbre.
// Notes that overlap (the bell's ring, the soft one's) have peaks low enough that, decaying from
// the first millisecond, they still stay under 1 when they add up. The table itself is
// lib/rest-sounds.ts, which has no audio in it, so the store can read the choice without this
// module.
export { CHIME_PEAK, REST_SOUNDS, REST_SOUND_IDS, restSoundOf } from './rest-sounds.ts'
// A sound of one's own (lib/user-sounds.js): 'u:' and the sha-256 of its WAV in the media store.
// Decoded once per context and kept; a file this device does not have (yet) plays the chime.
const USER_TONE = /^u:([0-9a-f]{64})$/
const ownBuffers = new Map<string, AudioBuffer>()
let ownCtx: AudioContext | null = null
/** Where a sound of one's own comes from: a Blob, or a stored record holding one. */
export type OwnSoundSource = (hash: string) => Promise<Blob | { blob?: Blob } | null | undefined>
let loadOwnBlob: OwnSoundSource = async (hash) => {
  const { mediaStore } = await import('./media-store.ts')
  return mediaStore.get(hash)
}
/** Test seam: where a sound of one's own comes from. */
export function _setOwnSoundSource(fn: OwnSoundSource): void {
  loadOwnBlob = fn
  ownBuffers.clear()
}
async function playOwn(hash: string): Promise<void> {
  const ctx = wake()
  if (ownCtx !== ctx) {
    ownCtx = ctx
    ownBuffers.clear()
  }
  let buf = ownBuffers.get(hash)
  if (!buf) {
    const got = await loadOwnBlob(hash)
    const blob = got instanceof Blob ? got : got && 'blob' in got ? got.blob : undefined
    if (!blob) throw new Error('no file')
    const bytes = await blob.arrayBuffer()
    buf = await new Promise<AudioBuffer>((resolve, reject) => {
      // An old Safari answers through the callbacks only, without a promise.
      const p: Promise<AudioBuffer> | undefined = ctx.decodeAudioData(bytes, resolve, reject)
      if (p && p.then) p.then(resolve, reject)
    })
    ownBuffers.set(hash, buf)
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.connect(ctx.destination)
  src.start(ctx.currentTime)
  sleepAfter(buf.duration)
}
/** Plays a sound of one's own now; resolves false when it could not (no file, no decoder). */
export function playUserTone(enabled: unknown, tone?: string | null | undefined): Promise<boolean> {
  const m = USER_TONE.exec(tone || '')
  const hash = m?.[1]
  if (!enabled || !hash) return Promise.resolve(false)
  return playOwn(hash).then(
    () => true,
    () => false,
  )
}

// `kind` is a REST_SOUNDS id; `true` (the old "classic" switch) still means the classic beeps;
// 'u:<hash>' a sound of one's own, with the chime when that cannot be played.
export function chime(enabled: unknown, kind?: string | boolean | null): void {
  if (!enabled) return
  if (typeof kind === 'string' && USER_TONE.test(kind)) {
    void playUserTone(true, kind).then((ok) => {
      if (!ok) chime(true, 'chime')
    })
    return
  }
  const id = kind === true ? 'classic' : kind
  const snd = typeof id === 'string' && Object.hasOwn(REST_SOUNDS, id) ? REST_SOUNDS[id as RestSoundId] : REST_SOUNDS.chime
  try {
    for (const [freq, dur, when, glide] of snd.notes) {
      tone(
        freq,
        dur,
        when,
        snd === REST_SOUNDS.classic ? {} : { peak: snd.peak, hold: snd.hold, timbre: snd.timbre, glide },
      )
    }
  } catch {
    /* */
  }
}

// Call from inside a tap. Gets the context created and running while the browser still counts
// this as a user gesture; it goes back to sleep on its own. Nothing audible.
export function unlock(enabled: unknown): void {
  if (!enabled) return
  try {
    wake()
    sleepAfter(0)
  } catch {
    /* */
  }
}

// Settings → "Play sounds when the phone is on silent". Offered only where it means something:
// a WebKit with the audio-session API (iOS 17+) on a device that has a ring/silent switch or its
// Control Centre equivalent — iPhone, or an iPad (which reports itself as a Mac with a touch
// screen). macOS Safari has the API but no switch, and other browsers have neither.
// 'playback' ignores the switch; 'auto' is the browser's own choice (Ambient for a page like
// this one). Applied by App.tsx whenever the setting is loaded or changed.
// WebKit's audio session (iOS 17+): not in every DOM typing, so read through a guard.
interface AudioSessionLike {
  type: string
}
const audioSessionOf = (): AudioSessionLike | null => {
  if (typeof navigator === 'undefined' || !('audioSession' in navigator)) return null
  const s: unknown = navigator.audioSession
  return s && typeof s === 'object' ? (s as AudioSessionLike) : null
}
export const playOnSilentSupported = (): boolean => {
  if (!audioSessionOf()) return false
  return appleTouchDevice()
}
// An iPhone or iPad, in Safari or as a home-screen web app (an iPad reports itself as a Mac with
// a touch screen). Settings says "Not on iPhone" on the Vibrate row here.
export const appleTouchDevice = (): boolean => {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}
export function setPlayOnSilent(on: unknown): void {
  const session = audioSessionOf()
  if (!session || !playOnSilentSupported()) return
  try {
    session.type = on ? 'playback' : 'auto'
  } catch {
    /* */
  }
}

// Settings → "Vibrate" (Discord, asierlama): the buzz at the end of a rest or a hold and on a set
// tick, switched on its own the way Sounds is. A page-level switch like setPlayOnSilent, applied
// by App.tsx, so the places that buzz do not each have to read the profile. On by default.
let buzz = true
export function setVibrate(on: unknown): void {
  buzz = on !== false
}
// Offered where the browser can buzz at all: iOS has no navigator.vibrate.
export const vibrateSupported = (): boolean => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
export function vibrate(p: VibratePattern): void {
  if (!buzz) return
  try {
    navigator.vibrate && navigator.vibrate(p)
  } catch {
    /* */
  }
}

// The end of a rest or a hold: an ordinary buzz.
export const alertBuzz = (p: VibratePattern): void => vibrate(p)
