import * as stylex from '@stylexjs/stylex'
import { styles } from './YouTubeVideo.styles.ts'
import type { MouseEvent } from 'react'
import { useState } from 'react'
import Icon from './Icon.tsx'

// No iframe, thumbnail or YouTube request until the user chooses to watch. The card says where the
// video comes from, because that tap is the moment Google sees the phone's address
// (website/privacy.html). The player is youtube-nocookie.com, the only frame host the web image's
// CSP allows (web/Dockerfile). It asks for the origin as its referrer itself: the instance's page
// policy is same-origin, and YouTube's embed refuses to play without one (Error 153).

export default function YouTubeVideo({
  videoId,
  compact,
  mini,
}: {
  videoId: string
  compact?: boolean
  mini?: boolean
}) {
  const [playing, setPlaying] = useState(false)
  const inline = true
  const open = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    window.open('https://www.youtube.com/watch?v=' + videoId, '_blank', 'noopener,noreferrer')
  }
  return (
    <div className={'youtube-video' + (compact ? ' compact' : '')} data-swipe-ignore>
      {playing ? (
        <>
          <iframe
            title={'Watch video' + ' · YouTube'}
            src={'https://www.youtube-nocookie.com/embed/' + videoId + '?autoplay=1&playsinline=1'}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
          <div className={'youtube-actions ' + stylex.props(styles.youtubeActions).className}>
            <button
              type="button"
              className="btn sm"
              onClick={(e) => {
                e.stopPropagation()
                setPlaying(false)
              }}
            >
              Close
            </button>
            <button type="button" className="btn sm" onClick={open}>
              Open link · YouTube
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          className={'exlink-card' + (mini ? ' mini' : '')}
          onClick={(e) => {
            if (inline) {
              e.stopPropagation()
              setPlaying(true)
            } else open(e)
          }}
        >
          <span className="exlink-icon">
            <Icon name="play" />
          </span>
          <span className="exlink-meta">
            <span className="exlink-title">Watch video</span>
            {!mini && (
              <span className="exlink-sub">
                {inline ? 'Plays from YouTube, and only once you tap' : 'Opens in YouTube'}
              </span>
            )}
          </span>
          <Icon name="chevronRight" className="exlink-arr" />
        </button>
      )}
    </div>
  )
}
