import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { StoredMediaProps } from './custom-media-core.ts'
import { useMediaUrl } from './use-media-url.ts'
import Tile from './StoredMediaTile.tsx'
import {
  loops,
  mediaHint,
  muteStoredVideo,
  observeStoredVideo,
  playStoredVideo,
  tapStoredVideo,
} from './custom-media-core.ts'
import { prefetchAllowed } from '../lib/media-prefetch.ts'
import Icon from './Icon.tsx'

export function CustomVideo({
  m,
  id,
  cls,
  name,
  toggle,
  mini,
  still,
}: StoredMediaProps<ReactNode> & { still: boolean }) {
  const loop = loops(m)
  const poster = useMediaUrl(m.poster || null)
  // The file itself only comes down unasked where a few MB cost nothing; otherwise on the tap.
  const main = useMediaUrl(m, { auto: prefetchAllowed() })
  const ref = useRef<HTMLVideoElement | null>(null)
  const box = useRef<HTMLDivElement>(null)
  // Whether the box is on screen. Taken as yes until the observer says otherwise, so a browser
  // without one simply plays; with one, the first answer comes within a frame.
  const [visible, setVisible] = useState(true)
  // What a tap asked for: null until the first tap, then play (true) or pause (false).
  const [asked, setAsked] = useState<boolean | null>(null)
  const [playing, setPlaying] = useState(false)
  const [broken, setBroken] = useState(false)
  // A long video is playing with sound and controls since its tap.
  const [open, setOpen] = useState(false)
  // A short clip loops by itself where it may; a long one, or one that may not, waits for a tap.
  // Either way only while it can be seen: a card beside the one on screen (the swipe layout keeps
  // its neighbours rendered), one scrolled away in the list, or a sheet still sliding in does not
  // decode anything.
  const shouldPlay = visible && (asked ?? (loop && !still))

  useEffect(() => {
    const el = ref.current
    if (!el || !main.url) return
    playStoredVideo(el, shouldPlay, setPlaying, () => setAsked(false))
  }, [shouldPlay, main.url])

  useEffect(
    () =>
      observeStoredVideo(box.current, (inView) => {
        setVisible(inView)
        // A long video leaving the screen stays paused when it comes back: it has sound.
        if (!inView && !loopRef.current) setAsked((a) => (a ? false : a))
      }),
    [],
  )
  const loopRef = useRef(loop)
  loopRef.current = loop && !open

  const onTap = () =>
    tapStoredVideo(
      { broken, ready: !!main.url, loop, open, shouldPlay },
      {
        retry: () => {
          setBroken(false)
          main.load()
          poster.load()
        },
        load: main.load,
        setAsked,
        setOpen,
      },
    )

  const loading = !main.url && main.status === 'loading'
  const hint = !mini && !broken && !(open && main.url)
  return (
    <div
      ref={box}
      className={cls + (broken || (!main.url && !poster.url) ? ' broken' : '')}
      id={id}
      onClick={open && main.url ? undefined : onTap}
    >
      {main.url && !broken ? (
        <video
          ref={(el) => {
            ref.current = el
            if (el && !open) muteStoredVideo(el)
          }}
          src={main.url}
          poster={poster.url || undefined}
          playsInline
          loop={loop && !open}
          controls={open}
          muted={!open}
          preload={loop ? 'auto' : 'metadata'}
          aria-label={name}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setBroken(true)}
        />
      ) : poster.url && !broken ? (
        <img decoding="async" draggable={false} src={poster.url} alt={name} />
      ) : (
        <Tile />
      )}
      {toggle}
      {hint && (
        <span className="gifhint">
          <Icon name={playing ? 'pause' : 'play'} />
          {mediaHint(playing, loading)}
        </span>
      )}
    </div>
  )
}
