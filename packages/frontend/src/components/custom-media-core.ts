import type { MediaRef } from '../lib/domain-types.ts'
import { cleanUrl, linkKind } from '../lib/media-refs.ts'
import { LOOP_MAX_SEC } from '../lib/media-limits.ts'
import { youtubeId } from '../lib/youtube.ts'
import type { MediaFail } from './media-core.ts'

export interface MediaExercise {
  id?: string
  n?: string
  custom?: boolean
  media?: unknown
  url?: unknown
}

export interface CustomThumbProps {
  ex: MediaExercise | null | undefined
}

export interface LinkCardProps {
  url: unknown
  compact?: boolean
  mini?: boolean
}

export interface CustomMediaProps {
  ex: MediaExercise | null | undefined
  id?: string
  compact?: boolean
  minimizable?: boolean
  sayAs?: string
}

export interface StoredMediaProps<Toggle> {
  m: MediaRef
  id?: string
  cls: string
  name: string
  toggle?: Toggle
  mini?: boolean
}

export interface MediaViewProps {
  m: MediaRef | null | undefined
  cls?: string
  name?: string
  still?: boolean
}

/** Opens a link after a tap: sanitised again here, since plan files and backups can bring any
 *  string in, and in a new browsing context with no opener and no Referer. */
export function openExternal(url: unknown) {
  const u = cleanUrl(url)
  if (u) window.open(u, '_blank', 'noopener,noreferrer')
}

export const reducedMotion = () => {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

// iOS plays a video inline and unasked only when it is muted from the start, and React sets
// `muted` as a property after the element exists — too late for Safari's autoplay check. So the
// attribute is written by hand before the source is attached.
export const muteStoredVideo = (el: HTMLVideoElement | null) => {
  if (!el) return
  el.muted = true
  el.defaultMuted = true
  el.setAttribute('muted', '')
}

export const thumbnailIcon = (m: MediaRef | null, link: string | null) =>
  m?.kind === 'video' || (link && linkKind(link) === 'video') ? 'play' : link ? 'link' : 'dumbbell'

export function linkCardInfo(url: unknown) {
  const href = cleanUrl(url)
  if (!href) return null
  let host = ''
  try {
    host = new URL(href).hostname
  } catch {
    /* cleanUrl already vouched for it */
  }
  return { href, videoId: youtubeId(href), video: linkKind(href) === 'video', host }
}

export const youTubeEmbed = (id: string) => 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1'
export const openYouTube = (id: string) => openExternal('https://www.youtube.com/watch?v=' + id)

export const mediaClass = (compact?: boolean, mini?: boolean) =>
  'exmedia' + (compact ? ' compact' : '') + (mini ? ' mini' : '')

export const linkCardClass = (compact?: boolean, mini?: boolean) =>
  'exlink-card' + (compact ? ' compact' : '') + (mini ? ' mini' : '')

export function gifFrame(playing: boolean, failed: MediaFail, main: string | null, poster: string | null) {
  const showGif = playing && failed == null && !!main
  const src = showGif ? main : poster || (failed == null ? main : null)
  return { src, showGif, broken: !src || failed === 'all' }
}

export const loops = (m: MediaRef) => m.dur != null && m.dur <= LOOP_MAX_SEC

interface VideoTapState {
  broken: boolean
  ready: boolean
  loop: boolean
  open: boolean
  shouldPlay: boolean
}

interface VideoTapUpdates {
  retry: () => void
  load: () => void
  setAsked: (value: boolean) => void
  setOpen: (value: boolean) => void
}

export function tapStoredVideo(state: VideoTapState, updates: VideoTapUpdates) {
  if (state.open && state.ready) return
  if (state.broken) {
    updates.retry()
    return
  }
  if (!state.ready) updates.load()
  // The first tap on a long clip hands it the browser's controls, with sound.
  if (!state.loop) updates.setOpen(true)
  updates.setAsked(!state.ready || !state.loop || !state.shouldPlay)
}

export function playStoredVideo(
  el: HTMLVideoElement,
  play: boolean,
  setPlaying: (value: boolean) => void,
  refuse: () => void,
) {
  if (!play) {
    el.pause()
    return
  }
  // An AbortError can come from our own pause() when a card slides off screen. Only a
  // gesture refusal should make it wait for a tap when it next comes into view.
  const pending: Promise<void> | undefined = el.play()
  if (pending && typeof pending.then === 'function') {
    pending.then(
      () => setPlaying(true),
      (error: unknown) => {
        if (error != null && typeof error === 'object' && 'name' in error && error.name === 'NotAllowedError') {
          setPlaying(false)
          refuse()
        } else setPlaying(!el.paused)
      },
    )
  }
}

export function observeStoredVideo(el: HTMLDivElement | null | undefined, setVisible: (visible: boolean) => void) {
  if (!el || typeof IntersectionObserver !== 'function') return
  const observer = new IntersectionObserver(([entry]) => {
    if (entry) setVisible(entry.isIntersecting)
  })
  observer.observe(el)
  return () => observer.disconnect()
}

export const mediaHint = (playing: boolean, loading = false) =>
  loading ? 'Loading…' : playing ? 'tap to pause' : 'tap to play'
