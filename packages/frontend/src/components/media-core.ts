// What the exercise picture decides, for the React Media (Media.tsx) and the Solid one
// (Media.solid.tsx, Thumb.solid.tsx) alike (migration-plan.md, C2): your own media on a built-in,
// the YouTube cards under it, which animation source plays, what a failed load or a tap does, and the
// clip autoplay. Framework-free; each side keeps its own state and calls these.
import { gifSrc, isCustomEx, isVideoSrc, type ExerciseLike } from '../lib/exercises.ts'
import type { AppState, Exercise } from '../lib/domain-types.ts'
import { animationSources } from '../lib/animation-sources.ts'
import { exMediaOf } from '../lib/ex-media.ts'
import { youtubeId, youtubeLinks } from '../lib/youtube.ts'
import type { MediaExercise } from './custom-media-core.ts'

/** What a thumbnail reads: a built-in's still, or a custom exercise's own media or link. */
export type ThumbExercise = ExerciseLike & MediaExercise

/** What the exercise picture is given, React or Solid. */
export interface MediaProps {
  ex: Exercise
  id?: string
  compact?: boolean
  minimizable?: boolean
  sayAs?: string
  /** The exercise's notes: YouTube links in them show as cards below the picture. */
  notes?: string
}

/** The built-in exercise whose own media (lib/ex-media.ts) can apply, or null for a custom one. */
export const ownMediaId = (ex: ExerciseLike | null | undefined) => (ex && !isCustomEx(ex) ? ex.id : null)

/** Your own photo or video on this built-in exercise, from its raw S.exMedia entry, or null. */
export function ownMediaOf(id: string | null | undefined, entry: unknown) {
  return id && entry ? exMediaOf({ exMedia: { [id]: entry } } as Pick<AppState, 'exMedia'>, id) : null
}

/** The YouTube links in the notes, less the custom exercise's own video link. */
export const mediaLinks = (ex: Exercise, notes: string | undefined) => {
  const custom = isCustomEx(ex)
  return youtubeLinks(notes).filter((url) => !custom || youtubeId(url) !== youtubeId(('url' in ex && ex.url) || ''))
}

/** Whether the exercise has its animation (a built-in; a custom one never goes through gifSrc). */
export const hasAnimation = (ex: Exercise) => 'gif' in ex && !!ex.gif

// 'gif' → the animation failed, the still is showing; 'all' → the still failed too.
export type MediaFail = 'gif' | 'all' | null

/** The built-in animation's state: playing or paused, what failed, and which source is tried. */
export interface MediaPlay {
  playing: boolean
  failed: MediaFail
  tried: { key: string; i: number }
}

export const mediaStart = (key = ''): MediaPlay => ({ playing: true, failed: null, tried: { key, i: 0 } })

/** The sources the animation can play from, and the one it plays now (`play.tried`). */
export function mediaSource(ex: Exercise, body: string | null | undefined, play: MediaPlay) {
  const anim = animationSources(ex, body)
  const key = anim.sources.join('|')
  // A new set of sources (another exercise in the same place) starts from its first.
  const at = play.tried.key === key ? play.tried.i : 0
  const gif = anim.sources[Math.min(at, Math.max(0, anim.sources.length - 1))] || gifSrc(ex, body)
  const clip = hasAnimation(ex) && isVideoSrc(gif) ? gif : null
  return { anim, key, at, gif, clip, showGif: play.playing && play.failed == null && !anim.still }
}
export type MediaSource = ReturnType<typeof mediaSource>

/** A source that will not load hands over to the next; the last one shows the still, then the tile. */
export function afterMediaError(play: MediaPlay, src: MediaSource): MediaPlay {
  if (src.showGif && src.at < src.anim.sources.length - 1) return { ...play, tried: { key: src.key, i: src.at + 1 } }
  return { ...play, failed: src.showGif ? 'gif' : 'all' }
}

/** A tap tries again after a failure, does nothing on a still, and otherwise pauses or plays. */
export function afterMediaTap(play: MediaPlay, src: MediaSource): MediaPlay {
  if (play.failed) return mediaStart(src.key)
  if (src.anim.still) return play
  return { ...play, playing: !play.playing }
}

// React sets `muted` as a property only, never as the attribute, and some mobile browsers allow
// autoplay only for a video that carries the attribute: the loop sat on its first frame there. Set it
// before the first frame and start playback ourselves; a refusal leaves the still showing, which a tap
// can still start.
export function autoplayMuted(el: HTMLVideoElement | null) {
  if (!el) return
  el.muted = true
  el.defaultMuted = true
  el.setAttribute('muted', '')
  const p: Promise<void> | undefined = el.play?.()
  if (p && typeof p.catch === 'function') p.catch(() => {})
}

// An exercise's clip plays while it is on screen. Each one used to loop for as long as it was
// mounted: in the List layout every exercise of the workout has one, and five clips nobody could
// see decoded ~28 frames a second each (headless Chrome, synthetic clips). One observer for all of
// them pauses a clip that scrolls out of view and starts it again just before it comes back.
// Without IntersectionObserver (old browsers, tests) the clips simply loop as before.
let clipObserver: IntersectionObserver | null = null
// Only clips are observed (autoplayClip); checked by what they can do, not by their class.
const isPlayable = (el: Element): el is HTMLMediaElement => 'play' in el && 'pause' in el
const clipsInView = () =>
  clipObserver ||
  (clipObserver = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const v = e.target
        if (!isPlayable(v)) continue
        if (e.isIntersecting) {
          const p: Promise<void> | undefined = v.play?.()
          if (p && typeof p.catch === 'function') p.catch(() => {})
        } else v.pause?.()
      }
    },
    { rootMargin: '100px 0px' },
  ))
export function autoplayClip(el: HTMLVideoElement | null): (() => void) | undefined {
  autoplayMuted(el)
  if (!el || typeof IntersectionObserver === 'undefined') return
  const io = clipsInView()
  io.observe(el)
  return () => io.unobserve(el)
}
