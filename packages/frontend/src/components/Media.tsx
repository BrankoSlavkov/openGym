import * as stylex from '@stylexjs/stylex'
import { styles } from './Media.styles.ts'
import { useState, type MouseEvent } from 'react'
import { imgSrc, isCustomEx, figureOf, type ExerciseLike } from '../lib/exercises.ts'

import { useStore } from '../store/useStore.ts'
import { exerciseNameFor } from '../lib/exercise-name.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { exerciseNameText } from '../lib/format.ts'
import Icon from './Icon.tsx'
import CustomMedia, { CustomThumb, LinkCard } from './CustomMedia.tsx'
import { OwnMediaFlip } from './OwnExerciseMedia.tsx'
import {
  afterMediaError,
  afterMediaTap,
  autoplayClip,
  hasAnimation,
  mediaLinks,
  mediaSource,
  mediaStart,
  ownMediaId,
  ownMediaOf,
  type MediaPlay,
  type MediaProps,
  type ThumbExercise,
} from './media-core.ts'

// The rules are media-core.ts, shared with the Solid Media (Media.solid.tsx); tests import these here.
export { autoplayClip, autoplayMuted } from './media-core.ts'
export type { MediaProps, ThumbExercise } from './media-core.ts'

// Your own photo or video on this built-in exercise (lib/ex-media.js), or null. The raw entry is
// selected, then read, so the store hands back the same value until it changes.
function useOwnMedia(ex: ExerciseLike | null | undefined) {
  const id = ownMediaId(ex)
  const entry = useStore((s) => (id ? s.S.exMedia?.[id] : undefined))
  return ownMediaOf(id, entry)
}

// An exercise's picture, wherever one shows. A custom exercise goes to CustomMedia.tsx — its own
// photo, GIF, video or link, from the local media store — and never through imgSrc/gifSrc, which
// name files of the shipped dataset (a stray img/gif on a custom exercise, written by a fork, is
// ignored). The split is by component, not by branch, so each side keeps its own hooks in order.

export default function Media(p: MediaProps) {
  const size = useStore((s) => s.S.gifSize)
  const custom = isCustomEx(p.ex)
  const own = useOwnMedia(p.ex)
  const links = mediaLinks(p.ex, p.notes)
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
  // Playing or paused, and what failed: 'gif' → the animation failed, the still is showing; 'all' →
  // the still failed too. Media is fetched from wherever the build points (a mount, a CDN): a dropped
  // connection, an expired session on a gated instance or a CDN hiccup used to leave the browser's
  // broken-image glyph on a white block. Now the still stands in for the animation, a neutral tile
  // stands in for both, and a tap tries again — no text, so nothing new to translate. The animation's
  // sources (lib/animation-sources.ts): one that will not load hands over to the next first.
  const [play, setPlay] = useState<MediaPlay>(() => mediaStart())
  const gifSize = useStore((s) => s.S.gifSize)
  const body = useStore((s) => figureOf(s.S))
  const update = useStore((s) => s.update)
  const src = mediaSource(ex, body, play)
  const { anim, gif, clip, showGif } = src
  const { playing, failed } = play
  if (!hasAnimation(ex)) return null
  if (minimizable && gifSize === 'off') return null
  const mini = minimizable && gifSize === 'mini'
  const toggleSize = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    update((s) => {
      s.gifSize = mini ? 'full' : 'mini'
    })
  }
  const onError = () => setPlay((p) => afterMediaError(p, src))
  const onTap = () => setPlay((p) => afterMediaTap(p, src))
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

// A still that will not load (offline and never cached, a lapsed session on a gated instance, a
// CDN hiccup) gets the same neutral tile as an exercise without media, instead of the browser's
// broken-image glyph in a list of them (#281). The failure is remembered per image, so a list
// that re-renders does not ask again; a new exercise in the same slot tries its own.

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
