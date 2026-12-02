// The React workout's custom exercise picture, thumbnail and media viewer.
import { useState, type MouseEvent } from 'react'
import { useStore } from '../store/useStore.ts'
import { exerciseNameFor } from '../lib/exercise-name.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { exerciseNameText } from '../lib/format.ts'
import { mediaOf, cleanUrl } from '../lib/media-refs.ts'
import {
  linkCardClass,
  linkCardInfo,
  mediaClass,
  openExternal,
  reducedMotion,
  thumbnailIcon,
  type CustomThumbProps,
  type LinkCardProps,
  type CustomMediaProps,
  type MediaViewProps,
} from './custom-media-core.ts'
import { CustomGif } from './CustomGif.tsx'
import { CustomImage } from './CustomImage.tsx'
import { CustomVideo } from './CustomVideo.tsx'
import { useMediaUrl } from './use-media-url.ts'
import Icon from './Icon.tsx'
import YouTubeVideo from './YouTubeVideo.tsx'

export { useMediaUrl } from './use-media-url.ts'
export { openExternal } from './custom-media-core.ts'

export function CustomThumb({ ex }: CustomThumbProps) {
  const m = mediaOf(ex)
  const link = m ? null : cleanUrl(ex?.url)
  const poster = useMediaUrl(m?.poster || null)
  const [broken, setBroken] = useState<string | null>(null)
  if (poster.url && broken !== poster.url) {
    return (
      <img
        className="thumb"
        loading="lazy"
        decoding="async"
        draggable={false}
        src={poster.url}
        alt=""
        onError={() => setBroken(poster.url)}
      />
    )
  }
  const icon = thumbnailIcon(m, link)
  return (
    <div className="thumb thumb-x">
      <Icon name={icon} />
    </div>
  )
}

/* ------------------------------------------------------------------ links ---------------- */

// #246's card, as a <button> rather than a link: nothing on the page points at the address, so
// the browser has nothing to prefetch or preconnect to.
export function LinkCard({ url, compact, mini }: LinkCardProps) {
  const info = linkCardInfo(url)
  if (!info) return null
  const { href, videoId, video, host } = info
  if (videoId) return <YouTubeVideo key={videoId} videoId={videoId} compact={compact} mini={mini} />
  return (
    <button
      type="button"
      className={linkCardClass(compact, mini)}
      data-swipe-ignore
      onClick={(e) => {
        e.stopPropagation()
        openExternal(href)
      }}
    >
      <span className="exlink-icon">
        <Icon name={video ? 'play' : 'link'} />
      </span>
      <span className="exlink-meta">
        <span className="exlink-title">{video ? 'Watch video' : 'Open link'}</span>
        {!mini && host && (
          <span className="exlink-sub" dir="ltr">
            {host}
          </span>
        )}
      </span>
      <Icon name="chevronRight" className="exlink-arr" />
    </button>
  )
}

/* ------------------------------------------------------------------ the big picture ------- */

export default function CustomMedia({ ex, id, compact, minimizable, sayAs }: CustomMediaProps) {
  const gifSize = useStore((s) => s.S.gifSize)
  const update = useStore((s) => s.update)
  // The workout's list layout, from the store: only the workout card is minimizable.
  const listLayout = useStore((s) => !!minimizable && (s.S.active?.workoutView || s.S.workoutView) === 'list')
  const m = mediaOf(ex)
  const link = cleanUrl(ex?.url)
  if (!m && !link) return null
  if (minimizable && gifSize === 'off') return null
  const mini = !!minimizable && gifSize === 'mini'
  const toggleSize = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    update((s) => {
      s.gifSize = mini ? 'full' : 'mini'
    })
  }
  const toggle = minimizable ? (
    // named like the catalogue's (Media.tsx): "My Curl: Minimize", one per exercise in a list (P4)
    <button
      className="giftoggle"
      aria-label={nameIn(sayAs || exerciseNameText(ex), mini ? 'Expand' : 'Minimize')}
      onClick={toggleSize}
    >
      <Icon name={mini ? 'expand' : 'minimize'} />
      {mini ? 'Expand' : 'Minimize'}
    </button>
  ) : null
  const cls = mediaClass(compact, mini)
  const name = exerciseNameFor(ex)
  if (!m) return <LinkCard url={link} compact={compact} mini={mini} />
  const body =
    m.kind === 'video' ? (
      <CustomVideo
        key={m.hash}
        m={m}
        id={id}
        cls={cls}
        name={name}
        toggle={toggle}
        mini={mini}
        still={listLayout || reducedMotion()}
      />
    ) : m.kind === 'gif' ? (
      <CustomGif key={m.hash} m={m} id={id} cls={cls} name={name} toggle={toggle} mini={mini} />
    ) : (
      <CustomImage key={m.hash} m={m} id={id} cls={cls} name={name} toggle={toggle} />
    )
  return (
    <>
      {body}
      {link && !mini && <LinkCard url={link} compact />}
    </>
  )
}

/**
 * One stored photo, GIF or video on its own, with the same rules as an exercise's: an image
 * shows, a GIF plays and a tap stills it, a short clip loops muted, a long one shows its poster
 * and plays with sound and controls on a tap. What the viewer of a workout's photos and videos
 * shows (WorkoutMedia.tsx). `m` must already have passed normalizeMediaRef.
 */
export function MediaView({ m, cls = 'exmedia', name = '', still = false }: MediaViewProps) {
  if (!m) return null
  const motionless = still || reducedMotion()
  return m.kind === 'video' ? (
    <CustomVideo key={m.hash} m={m} cls={cls} name={name} still={motionless} />
  ) : m.kind === 'gif' ? (
    <CustomGif key={m.hash} m={m} cls={cls} name={name} />
  ) : (
    <CustomImage key={m.hash} m={m} cls={cls} name={name} />
  )
}
