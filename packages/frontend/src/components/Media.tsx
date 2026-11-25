import * as stylex from '@stylexjs/stylex'
import { styles } from './Media.styles.ts'
import { useState, type MouseEvent } from 'react'
import { imgSrc, gifSrc, isVideoSrc, isCustomEx, figureOf, type ExerciseLike } from '../lib/exercises.ts'
import type { Exercise } from '../lib/domain-types.ts'

import { useStore } from '../store/useStore.ts'
import { exerciseNameFor } from '../lib/exercise-name.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { exerciseNameText } from '../lib/format.ts'
import Icon from './Icon.tsx'
import CustomMedia, { CustomThumb, LinkCard, type MediaExercise } from './CustomMedia.tsx'
import { youtubeId, youtubeLinks } from '../lib/youtube.ts'
import { animationSources } from '../lib/animation-sources.ts'
import { OwnMediaFlip } from './OwnExerciseMedia.tsx'
import { exMediaOf } from '../lib/ex-media.ts'

// Your own photo or video on this built-in exercise (lib/ex-media.js), or null. The raw entry is
// selected, then read, so the store hands back the same value until it changes.
function useOwnMedia(ex: ExerciseLike | null | undefined) {
  const id = ex && !isCustomEx(ex) ? ex.id : null
  const entry = useStore((s) => (id ? s.S.exMedia?.[id] : undefined))
  return id && entry ? exMediaOf({ exMedia: { [id]: entry } }, id) : null
}

// An exercise's picture, wherever one shows. A custom exercise goes to CustomMedia.tsx — its own
// photo, GIF, video or link, from the local media store — and never through imgSrc/gifSrc, which
// name files of the shipped dataset (a stray img/gif on a custom exercise, written by a fork, is
// ignored). The split is by component, not by branch, so each side keeps its own hooks in order.
export interface MediaProps {
  ex: Exercise
  id?: string
  compact?: boolean
  minimizable?: boolean
  sayAs?: string
  /** The exercise's notes: YouTube links in them show as cards below the picture. */
  notes?: string
}

export default function Media(p: MediaProps) {
  const size = useStore((s) => s.S.gifSize)
  const custom = isCustomEx(p.ex)
  const own = useOwnMedia(p.ex)
  const links = youtubeLinks(p.notes).filter((url) => !custom || youtubeId(url) !== youtubeId(('url' in p.ex && p.ex.url) || ''))
  // Yours or the animation, whichever the exercise shows first, with a switch on the picture.
  const flip = own && 'gif' in p.ex && p.ex.gif ? <OwnMediaFlip exId={p.ex.id} showing={own.show} /> : null
  return (
    <>
      {custom ? (
        <CustomMedia {...p} />
      ) : own && (own.show === 'own' || !('gif' in p.ex && p.ex.gif)) ? (
        <div className={'own-wrap ' + stylex.props(styles.ownWrap).className}>
          <CustomMedia {...p} ex={{ ...p.ex, custom: true, media: own.m, url: undefined }} />
          {flip}
        </div>
      ) : own ? (
        <div className={'own-wrap ' + stylex.props(styles.ownWrap).className}>
          <BuiltinMedia {...p} />
          {flip}
        </div>
      ) : (
        <BuiltinMedia {...p} />
      )}
      {(!p.minimizable || size !== 'off') &&
        links.map((url) => (
          <LinkCard key={url} url={url} compact={p.compact} mini={!!p.minimizable && size === 'mini'} />
        ))}
    </>
  )
}

// Big autoplaying animation; tap toggles to the still frame. `compact` shrinks it (superset cards).
// `minimizable` (workout view) adds a persistent minimize/expand control so the animation stops
// eating the screen; the chosen size is saved to settings and carries across exercises and
// future workouts (issue #12). Settings can also turn workout media off entirely
// (gifSize 'off') — then nothing renders here and the exercise card closes up, exactly like
// an exercise without media. Any other/legacy value behaves as 'full'.
function BuiltinMedia({ ex, id, compact, minimizable, sayAs }: MediaProps) {
  const [playing, setPlaying] = useState(true)
  // 'gif' → the animation failed, the still is showing; 'all' → the still failed too. Media is
  // fetched from wherever the build points (a mount, a CDN): a dropped connection, an expired
  // session on a gated instance or a CDN hiccup used to leave the browser's broken-image glyph
  // on a white block. Now the still stands in for the animation, a neutral tile stands in for
  // both, and a tap tries again — no text, so nothing new to translate.
  const [failed, setFailed] = useState<'gif' | 'all' | null>(null)
  const gifSize = useStore((s) => s.S.gifSize)
  const body = useStore((s) => figureOf(s.S))
  const update = useStore((s) => s.update)
  // The animation's sources (lib/animation-sources.ts): one that will not load hands over to the
  // next before the still is shown.
  const anim = animationSources(ex, body)
  const sourcesKey = anim.sources.join('|')
  const [tried, setTried] = useState({ key: sourcesKey, i: 0 })
  const at = tried.key === sourcesKey ? tried.i : 0
  const gif = anim.sources[Math.min(at, Math.max(0, anim.sources.length - 1))] || gifSrc(ex, body)
  const hasGif = 'gif' in ex && !!ex.gif
  const clip = hasGif && isVideoSrc(gif) ? gif : null
  if (!hasGif) return null
  if (minimizable && gifSize === 'off') return null
  const mini = minimizable && gifSize === 'mini'
  const toggleSize = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    update((s) => {
      s.gifSize = mini ? 'full' : 'mini'
    })
  }
  const showGif = playing && failed == null && !anim.still
  const onError = () => {
    if (showGif && at < anim.sources.length - 1) {
      setTried({ key: sourcesKey, i: at + 1 })
      return
    }
    setFailed(showGif ? 'gif' : 'all')
  }
  const onTap = () => {
    if (failed) {
      setFailed(null)
      setPlaying(true)
      setTried({ key: sourcesKey, i: 0 })
      return
    }
    if (anim.still) return
    setPlaying((p) => !p)
  }
  return (
    <div
      className={'exmedia' + (compact ? ' compact' : '') + (mini ? ' mini' : '') + (failed === 'all' ? ' broken' : '')}
      id={id}
      onClick={onTap}
    >
      {failed === 'all' ? (
        <div className="exmedia-x">
          <Icon name="dumbbell" />
        </div>
      ) : showGif && clip ? (
        // No poster: the still above stands in while the clip loads.
        <video
          ref={autoplayClip}
          className="catvid"
          src={clip}
          autoPlay
          muted
          loop
          playsInline
          disablePictureInPicture
          aria-label={exerciseNameFor(ex)}
          onError={onError}
        />
      ) : (
        <img
          decoding="async"
          draggable={false}
          src={showGif ? gif : imgSrc(ex, body)}
          alt={exerciseNameFor(ex)}
          onError={onError}
        />
      )}
      {minimizable && (
        // "Barbell Curl: Minimize" for a screen reader: the workout's header has a Minimize of its
        // own, and a superset or a list view has one of these per exercise (P4).
        <button
          className="giftoggle"
          aria-label={nameIn(sayAs || exerciseNameText(ex), mini ? 'Expand' : 'Minimize')}
          onClick={toggleSize}
        >
          <Icon name={mini ? 'expand' : 'minimize'} />
          {mini ? 'Expand' : 'Minimize'}
        </button>
      )}
      {!mini && !failed && !anim.still && (
        <span className="gifhint">
          <Icon name={playing ? 'pause' : 'play'} />
          {playing ? 'tap to pause' : 'tap to play'}
        </span>
      )}
    </div>
  )
}

// React sets `muted` as a property only, never as the attribute, and some mobile browsers allow
// autoplay only for a video that carries the attribute: the loop sat on its first frame there. Set it before the first frame and start playback
// ourselves; a refusal leaves the still showing, which a tap can still start.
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

// A still that will not load (offline and never cached, a lapsed session on a gated instance, a
// CDN hiccup) gets the same neutral tile as an exercise without media, instead of the browser's
// broken-image glyph in a list of them (#281). The failure is remembered per image, so a list
// that re-renders does not ask again; a new exercise in the same slot tries its own.
/** What a thumbnail reads: a built-in's still, or a custom exercise's own media or link. */
export type ThumbExercise = ExerciseLike & MediaExercise

export interface ThumbProps {
  ex: ThumbExercise
}

export function Thumb(p: ThumbProps) {
  const own = useOwnMedia(p.ex)
  if (own && own.show === 'own') return <CustomThumb ex={{ custom: true, media: own.m }} />
  return isCustomEx(p.ex) ? <CustomThumb {...p} /> : <BuiltinThumb {...p} />
}
function BuiltinThumb({ ex }: ThumbProps) {
  const body = useStore((s) => figureOf(s.S))
  const src = ex.img ? imgSrc(ex, body) : null
  const [broken, setBroken] = useState<string | null>(null)
  if (!src || broken === src)
    return (
      <div className="thumb thumb-x">
        <Icon name="dumbbell" />
      </div>
    )
  return (
    <img
      className="thumb"
      loading="lazy"
      decoding="async"
      draggable={false}
      src={src}
      alt=""
      onError={() => setBroken(src)}
    />
  )
}
