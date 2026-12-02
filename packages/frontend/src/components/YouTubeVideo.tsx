import * as stylex from '@stylexjs/stylex'
import { styles } from './YouTubeVideo.styles.ts'
import type { MouseEvent } from 'react'
import { useState } from 'react'
import { linkCardClass, openYouTube, youTubeEmbed } from './custom-media-core.ts'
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
  const open = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    openYouTube(videoId)
  }
  return (
    <div className={'youtube-video' + (compact ? ' compact' : '')} data-swipe-ignore>
      {playing ? (
        <>
          <iframe
            title={'Watch video' + ' · YouTube'}
            src={youTubeEmbed(videoId)}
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
          className={linkCardClass(false, mini)}
          onClick={(e) => {
            e.stopPropagation()
            setPlaying(true)
          }}
        >
          <span className="exlink-icon">
            <Icon name="play" />
          </span>
          <span className="exlink-meta">
            <span className="exlink-title">Watch video</span>
            {!mini && <span className="exlink-sub">Plays from YouTube, and only once you tap</span>}
          </span>
          <Icon name="chevronRight" className="exlink-arr" />
        </button>
      )}
    </div>
  )
}
