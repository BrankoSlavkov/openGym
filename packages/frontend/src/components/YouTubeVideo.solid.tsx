/** @jsxImportSource @solidjs/web */
import { createSignal, Show } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { styles } from './YouTubeVideo.styles.ts'
import { linkCardClass, openYouTube, youTubeEmbed } from './custom-media-core.ts'
import Icon from './Icon.solid.tsx'

// Mount the privacy-enhanced player only after a tap. YouTube requires an origin referrer (Error 153).
export default function YouTubeVideo(props: { videoId: string; compact?: boolean; mini?: boolean }) {
  const [playing, setPlaying] = createSignal(false)
  return (
    <div class={['youtube-video', props.compact && 'compact']} data-swipe-ignore>
      <Show
        when={playing()}
        fallback={
          <button
            type="button"
            class={linkCardClass(false, props.mini)}
            onClick={(event) => {
              event.stopPropagation()
              setPlaying(true)
            }}
          >
            <span class="exlink-icon">
              <Icon name="play" />
            </span>
            <span class="exlink-meta">
              <span class="exlink-title">Watch video</span>
              <Show when={!props.mini}>
                <span class="exlink-sub">Plays from YouTube, and only once you tap</span>
              </Show>
            </span>
            <Icon name="chevronRight" class="exlink-arr" />
          </button>
        }
      >
        <iframe
          title="Watch video · YouTube"
          src={youTubeEmbed(props.videoId)}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowfullscreen
          referrerpolicy="strict-origin-when-cross-origin"
        />
        <div {...sx('youtube-actions', styles.youtubeActions)}>
          <button
            type="button"
            class="btn sm"
            onClick={(event) => {
              event.stopPropagation()
              setPlaying(false)
            }}
          >
            Close
          </button>
          <button
            type="button"
            class="btn sm"
            onClick={(event) => {
              event.stopPropagation()
              openYouTube(props.videoId)
            }}
          >
            Open link · YouTube
          </button>
        </div>
      </Show>
    </div>
  )
}
