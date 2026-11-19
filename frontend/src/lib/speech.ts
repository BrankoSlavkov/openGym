// The voice behind Spoken cues (Settings → Timer alerts, lib/spoken-cues.js).
//
// It is the Web Speech API, which every current browser has (the music keeps its volume: a page
// cannot duck another app). It never pauses other audio.
//
// The voice (Settings → Timer alerts → Voice) is one of the browser's voices for the app's
// language, or the system's default when none is available. The pick stays in local storage
// because the available voices vary by device.
// Speed and pitch are numbers in S (speechRateN, speechPitch, 0.5 to 2, 1 is normal) and sync;
// `speechRate` (Slow, Normal, Fast) is how an app from before stored the speed, and is still
// written, rounded to the nearest of the three, for those apps.

import type { AppState } from './domain-types.ts'

type SpeechSettings = Pick<AppState, 'speechRate' | 'speechRateN' | 'speechPitch'>
export interface SpeechOptions {
  rate?: number
  pitch?: number
  voice?: string
  lang?: string
  queue?: boolean
}

const SPEECH_RATES = { slow: 0.8, normal: 1, fast: 1.25 }
export const speechRateOf = (S: SpeechSettings | null | undefined) =>
  S?.speechRate && Object.hasOwn(SPEECH_RATES, S.speechRate) ? S.speechRate : 'normal'
export const SPEECH_MIN = 0.5
export const SPEECH_MAX = 2
const clampSpeech = (n: number) => Math.round(Math.min(SPEECH_MAX, Math.max(SPEECH_MIN, n)) * 100) / 100
const okNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** The speed a profile speaks at, as a number (1 is normal). */
export const speechRateNum = (S: SpeechSettings | null | undefined) =>
  okNum(S?.speechRateN) ? clampSpeech(S.speechRateN) : SPEECH_RATES[speechRateOf(S)]
/** The pitch a profile speaks at (1 is normal). */
export const speechPitchNum = (S: SpeechSettings | null | undefined) =>
  okNum(S?.speechPitch) ? clampSpeech(S.speechPitch) : 1

/** Sets the speed on a store draft, and the old Slow/Normal/Fast field an older app reads. */
export function setSpeechRate(s: SpeechSettings, n: unknown) {
  if (!okNum(n)) return
  s.speechRateN = clampSpeech(n)
  s.speechRate = s.speechRateN < 0.9 ? 'slow' : s.speechRateN > 1.12 ? 'fast' : 'normal'
}
export function setSpeechPitch(s: SpeechSettings, n: unknown) {
  if (okNum(n)) s.speechPitch = clampSpeech(n)
}

const VOICE_KEY = 'og_speech_voice'
/** The voice picked on this device ('' for the system's default). */
export function pickedVoice() {
  try {
    return String(localStorage.getItem(VOICE_KEY) || '')
  } catch {
    return ''
  }
}
export function setPickedVoice(id: string | null | undefined) {
  try {
    if (id) localStorage.setItem(VOICE_KEY, String(id))
    else localStorage.removeItem(VOICE_KEY)
  } catch {
    /* private mode: the default voice */
  }
}

/** What speak() needs from a profile: { rate, pitch, voice }. */
export const voiceOpts = (S: SpeechSettings | null | undefined) => ({
  rate: speechRateNum(S),
  pitch: speechPitchNum(S),
  voice: pickedVoice(),
})

/** The app's language as a voice language: 'de-DE', 'pt-BR', 'ar' (no Unicode extensions). */
export const speechLang = (loc = 'en-GB') => String(loc || 'en-GB').split('-u-')[0] ?? 'en-GB'

const webSpeech = () =>
  typeof window !== 'undefined' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'
    ? window.speechSynthesis
    : null

/** Whether this browser can talk. */
export const speechSupported = () => !!webSpeech()

const normLang = (l: string) =>
  String(l || '')
    .replace('_', '-')
    .toLowerCase()
/** Whether a voice (`lang` as the engine gives it) speaks `lang`: the same language, any region. */
const voiceSpeaks = (vLang: string, lang: string) => {
  const a = normLang(vLang),
    b = normLang(lang)
  if (!a || !b) return false
  return a === b || a.split('-')[0] === b.split('-')[0]
}

// A voice for the language, picked once the browser has listed them: the one picked in Settings
// when it is there and speaks the language, else the browser's default voice for that language
// when it marks one, else the first that speaks it. None: the browser decides by `lang`.
function voiceFor(synth: SpeechSynthesis, lang: string, picked = '') {
  let voices: SpeechSynthesisVoice[]
  try {
    voices = synth.getVoices() || []
  } catch {
    return null
  }
  if (picked) {
    const own = voices.find((v) => v.voiceURI === picked || v.name === picked)
    if (own && voiceSpeaks(own.lang, lang)) return own
  }
  const base = (lang.split('-')[0] ?? '').toLowerCase()
  const exact = voices.filter((v) => (v.lang || '').toLowerCase().replace('_', '-') === lang.toLowerCase())
  const same = exact.length ? exact : voices.filter((v) => (v.lang || '').toLowerCase().startsWith(base))
  return same.find((v) => v.default) || same.find((v) => v.localService) || same[0] || null
}

function speakWeb(text: string, { lang, rate, pitch, voice }: Required<Omit<SpeechOptions, 'queue'>>) {
  const synth = webSpeech()
  if (!synth) return false
  try {
    const u = new window.SpeechSynthesisUtterance(text)
    u.lang = lang
    u.rate = rate
    if (pitch !== 1) u.pitch = pitch
    const v = voiceFor(synth, lang, voice)
    if (v) u.voice = v
    synth.speak(u)
    return true
  } catch {
    return false
  }
}

/**
 * Says `text` now. `queue: false` (a countdown number) cuts off whatever is still being said, so
 * "3" is never heard after "2"; the default waits its turn. Resolves true once something took it.
 */
export async function speak(
  text: string,
  { rate = 1, pitch = 1, voice = '', lang = speechLang(), queue = true }: SpeechOptions = {},
) {
  if (!text) return false

  if (!queue) {
    try {
      webSpeech()?.cancel()
    } catch {
      /* nothing to stop */
    }
  }
  return speakWeb(text, { lang, rate, pitch, voice })
}

// The browser lists its voices late (Chrome only after 'voiceschanged'): wait a moment for them.
function webVoices(synth: SpeechSynthesis, wait = 1500): Promise<SpeechSynthesisVoice[]> {
  let now: SpeechSynthesisVoice[]
  try {
    now = synth.getVoices() || []
  } catch {
    return Promise.resolve([])
  }
  if (now.length || typeof synth.addEventListener !== 'function') return Promise.resolve(now)
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      try {
        synth.removeEventListener('voiceschanged', done)
      } catch {
        /* */
      }
      try {
        resolve(synth.getVoices() || [])
      } catch {
        resolve([])
      }
    }
    const timer = setTimeout(done, wait)
    synth.addEventListener('voiceschanged', done)
  })
}

const regionName = (tag: string, ui: string) => {
  const region = String(tag || '').split(/[-_]/)[1]
  if (!region || !/^[a-z]{2}$|^\d{3}$/i.test(region)) return ''
  try {
    return new Intl.DisplayNames([ui || 'en'], { type: 'region' }).of(region.toUpperCase()) || ''
  } catch {
    return region.toUpperCase()
  }
}
/**
 * The picker's display name. Some voices give a region and a voice code, which we format
 * as "Germany · NFH".
 */
export function voiceLabel(v: { name?: string; id?: string } | null | undefined, ui = speechLang()) {
  const name = String(v?.name || v?.id || '')
  const code = /^([a-z]{2,3})[-_]([a-z0-9]{2,4})[-_]x[-_]([a-z0-9]+)(?:[-_](?:local|network))?$/i.exec(name)
  if (code?.[3]) return [regionName(name, ui), code[3].toUpperCase()].filter(Boolean).join(' · ')
  if (/^[a-z]{2,3}[-_][a-z0-9]{2,4}[-_]language$/i.test(name)) return regionName(name, ui) || name
  return name
}

/**
 * The voices this device has for `lang`, as [{ id, name, lang, online }], sorted by name with the
 * exact region first. Set `offline: true` to omit network voices.
 */
interface VoiceChoice {
  id: string
  name: string
  lang: string
  online: boolean
  quality?: 'enhanced' | 'premium'
}

export async function listVoices({ lang = speechLang(), offline = false } = {}): Promise<VoiceChoice[]> {
  let raw: VoiceChoice[] = []
  const synth = webSpeech()
  if (synth)
    raw = (await webVoices(synth)).map((v) => ({
      id: v.voiceURI || v.name,
      name: v.name,
      lang: v.lang,
      online: v.localService === false,
    }))
  const seen = new Set<string>()
  const out: VoiceChoice[] = []
  for (const v of raw) {
    if (!v || typeof v.id !== 'string' || !v.id || seen.has(v.id)) continue
    if (!voiceSpeaks(v.lang, lang)) continue
    const online = v.online === true
    if (offline && online) continue
    seen.add(v.id)
    const quality = v.quality === 'enhanced' || v.quality === 'premium' ? v.quality : null
    out.push({
      id: v.id,
      name: String(v.name || v.id),
      lang: String(v.lang || ''),
      online,
      ...(quality ? { quality } : {}),
    })
  }
  const exact = (v: VoiceChoice) => (normLang(v.lang) === normLang(lang) ? 0 : 1)
  return out.sort((a, b) => exact(a) - exact(b) || a.name.localeCompare(b.name))
}

/** Stops speaking, and drops what was still waiting to be said. */
export function hush() {
  try {
    webSpeech()?.cancel()
  } catch {
    /* nothing to stop */
  }
}
