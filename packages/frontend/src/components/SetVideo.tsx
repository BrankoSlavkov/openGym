// Your own form video of one set (lib/set-videos.js): filming it and playing it beside the set, in
// the React workout. "Your form videos" of an exercise, the saved video and Compare are Solid
// (set-video/*.solid.tsx, migration-plan.md E1), as are Solid versions of these for E3; what both
// do with a video is set-video/set-video-core.ts.
//
// Filming is the file input every phone already knows: capture="environment" opens the camera
// straight into video (the browser hands it to the system camera), the other
// button the phone's videos. A picked file goes through the same ingest as a workout's photo
// (useMediaPicker: sniffed by its bytes, metadata scrubbed, held to the size and length caps,
// a poster made) and lands in the local store as pending. Nothing is transcoded: the camera's own
// file is kept as it is, so the caps are the only bound (docs/MEDIA.md says why).
//
// Playback follows a form check: muted, looping, inline, with the browser's controls, a 0.5x
// switch to see the bottom of a squat, and full screen on a tap. Files show from the local store
// only, fetched there first when signed in (useMediaUrl); a video kept on the phone that filmed
// it is never asked for anywhere else.
import { componentStyles } from './SetVideo.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './SetVideo.styles.ts'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtClip } from '../lib/media-refs.ts'
import { limitsFrom } from '../lib/media-limits.ts'
import { detachSetVideo, filmsLocally, filmSecCap } from '../lib/set-videos.ts'
import { useMediaPicker } from './CustomMediaField.tsx'
import { useMediaUrl } from './CustomMedia.tsx'
import { Button, Row, Switch } from './ui.tsx'
import Icon from './Icon.tsx'
import type { ChangeEvent } from 'react'
import type { MediaRef } from '../lib/domain-types.ts'
import type { SetPlace } from '../lib/set-videos.ts'
import type { UIState } from '../store/useUI.ts'
import {
  attachPicked,
  fullScreen,
  mute,
  playerMessage,
  setFilmLocal,
  SPEEDS,
  speedText,
  stageRatio,
} from './set-video/set-video-core.ts'

const openSheet: UIState['openSheet'] = (render, opts) => useUI.getState().openSheet(render, opts)

/* ------------------------------------------------------------------ filming ------------- */

/**
 * The sheet "Film this set" opens: record or pick a video for set `at` ({ entry, set }) of the
 * session in progress. The one place that says where the videos go and that they stay private.
 */
export function filmSetSheet(at: SetPlace, title: string) {
  openSheet((close) => <FilmSetSheet at={at} title={title} close={close} />)
}

function FilmSetSheet({ at, title, close }: { at: SetPlace; title: string; close: () => void }) {
  const S = useStore((s) => s.S)
  const user = useStore((s) => s.user)
  const config = useStore((s) => s.config)
  const { pick, busy, busyLabel, warning, note, storable } = useMediaPicker()
  const cam = useRef<HTMLInputElement>(null)
  const lib = useRef<HTMLInputElement>(null)
  const sec = filmSecCap(limitsFrom(config))
  const local = filmsLocally(S, user, config)
  // The switch only means something where the videos would otherwise go up.
  const serverKeeps = !!user && !!config?.media?.sets
  const serverLacks = !!user && !!config && !config.media?.sets
  // A set video is kept here even where the server takes none (filmsLocally marks it), so only
  // a browser that cannot keep a file at all stops it.
  const canAdd = storable && !busy

  const onFile = async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files && ev.target.files[0]
    ev.target.value = '' // picking the same file again still fires onChange
    if (!file) return
    const got = await pick(file)
    if (got && attachPicked(at, got, user, config)) close()
  }

  return (
    <div className="fv-sheet">
      <h3 style={{ marginBottom: 4 }}>{title}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        {`Film from the side with your whole body in the frame. Up to ${sec} seconds.`}
      </div>
      <div className={'fv-film ' + stylex.props(styles.fvFilm).className}>
        <Button
          variant="primary"
          icon={busy ? undefined : 'camera'}
          disabled={!canAdd}
          onClick={() => cam.current?.click()}
        >
          {busy ? busyLabel : 'Record a video'}
        </Button>
        <Button icon="image" disabled={!canAdd} onClick={() => lib.current?.click()}>
          Choose from your videos
        </Button>
      </div>
      <input ref={cam} type="file" accept="video/*" capture="environment" hidden onChange={onFile} />
      <input ref={lib} type="file" accept="video/*" hidden onChange={onFile} />
      {serverKeeps && (
        <div className="card" style={{ padding: 0, margin: '12px 0 0' }}>
          <Row
            icon="phoneScreen"
            iconTint="var(--teal)"
            title="Keep videos on this phone only"
            subtitle={
              local
                ? 'New set videos are not uploaded to your server.'
                : 'Set videos go to your server like your photos.'
            }
          >
            <Switch aria-label="Keep videos on this phone only" checked={local} onChange={setFilmLocal} />
          </Row>
        </div>
      )}
      {serverLacks && (
        <div className="small dim fv-note">Your server doesn’t keep set videos, so this one stays on this phone.</div>
      )}
      {warning && <div className="small dim fv-note">{warning}</div>}
      {note && !serverLacks && <div className="small dim fv-note">{note}</div>}
      <div className="small dim fv-note fv-private">
        <Icon name="lock" />
        <span>Only for you. Your videos never go to the Coach, MCP, share cards, Wrapped or PDFs.</span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ playback ------------ */

// The stage takes the video's own shape (set-video-core.ts stageRatio).
const stageShape = (m: MediaRef | null | undefined) => {
  const k = stageRatio(m)
  return { aspectRatio: String(k), '--fv-r': k }
}

/**
 * One form video, playing: muted, looping, inline, with controls, 0.5x and full screen. `onRemove`
 * adds a Remove (asked once more), `onRefilm` a Film again. A video kept on another phone says so.
 */
export interface FormVideoPlayerProps {
  m: MediaRef
  label?: string
  onRemove?: () => void
  onRefilm?: () => void
  compact?: boolean
}

export function FormVideoPlayer({ m, label = '', onRemove, onRefilm, compact = false }: FormVideoPlayerProps) {
  const elsewhere = m.local === true
  const main = useMediaUrl(m, { auto: !elsewhere })
  const poster = useMediaUrl(m.poster || null, { auto: !elsewhere })
  const ref = useRef<HTMLVideoElement | null>(null)
  const [rate, setRate] = useState(1)
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (ref.current) ref.current.playbackRate = rate
  }, [rate, main.url])
  const full = () => fullScreen(ref.current)
  return (
    <div className={'fv-player' + (compact ? ' compact' : '')}>
      <div className="fv-stage" style={stageShape(m)}>
        {main.url ? (
          <video
            ref={(el) => {
              ref.current = el
              mute(el)
              if (el) el.playbackRate = rate
            }}
            src={main.url}
            poster={poster.url || undefined}
            playsInline
            autoPlay
            loop
            controls
            muted
            preload="auto"
            aria-label={label || 'Form video'}
          />
        ) : poster.url ? (
          <img src={poster.url} alt="" draggable={false} />
        ) : (
          <div className={'fv-x ' + stylex.props(styles.fvX).className}>
            <Icon name="play" />
          </div>
        )}
        {!main.url && (
          <div
            className={'fv-msg ' + stylex.props(styles.fvMsg).className}
            onClick={() => {
              if (!elsewhere) main.load()
            }}
          >
            {playerMessage(elsewhere, false, main.status)}
          </div>
        )}
      </div>
      <div className={'fv-bar ' + stylex.props(styles.fvBar).className}>
        <div
          className={'fv-speed ' + stylex.props(componentStyles.fvSpeed).className}
          role="group"
          aria-label="Playback speed"
        >
          {SPEEDS.map((r) => (
            <button
              key={r}
              type="button"
              className={'chip' + (rate === r ? ' on' : '')}
              aria-pressed={rate === r}
              onClick={() => setRate(r)}
              dir="ltr"
            >
              {speedText(r)}
            </button>
          ))}
        </div>
        {m.dur != null && (
          <span className="small dim" dir="ltr">
            {fmtClip(m.dur)}
          </span>
        )}
        <span style={{ flex: 1 }} />
        {onRefilm && (
          <button type="button" className="iconbtn" aria-label="Film again" title="Film again" onClick={onRefilm}>
            <Icon name="camera" />
          </button>
        )}
        {onRemove && (
          <button
            type="button"
            className="iconbtn"
            aria-label="Remove video"
            title="Remove video"
            onClick={() => setAsking((a) => !a)}
          >
            <Icon name="trash" />
          </button>
        )}
        <button
          type="button"
          className="iconbtn"
          aria-label="Full screen"
          title="Full screen"
          disabled={!main.url}
          onClick={full}
        >
          <Icon name="expand" />
        </button>
      </div>
      {asking && (
        <div className={'fv-ask ' + stylex.props(componentStyles.fvAsk).className}>
          <span>Remove this video?</span>
          <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setAsking(false)
              onRemove?.()
            }}
          >
            Remove
          </Button>
        </div>
      )}
    </div>
  )
}

/** The small badge under a set row with a video: its length, and a tap that opens or closes the
 *  player right there. */
export function SetVideoBadge({ m, open, onToggle }: { m: MediaRef; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={'fv-badge' + (open ? ' on' : '')} aria-expanded={open} onClick={onToggle}>
      <Icon name="camera" />
      <span>Form video</span>
      {m.dur != null && (
        <span className="dim" dir="ltr">
          {fmtClip(m.dur)}
        </span>
      )}
      <Icon name={open ? 'chevronUp' : 'chevronDown'} />
    </button>
  )
}

/** The player under a set of the session in progress, with Film again and Remove. */
export interface ActiveSetVideoProps {
  m: MediaRef
  at: SetPlace
  label?: string
  refilmTitle: string
}

export function ActiveSetVideo({ m, at, label, refilmTitle }: ActiveSetVideoProps) {
  const update = useStore((s) => s.update)
  return (
    <div className={'fv-inline ' + stylex.props(styles.fvInline).className}>
      <FormVideoPlayer
        m={m}
        label={label}
        compact
        onRefilm={() => filmSetSheet(at, refilmTitle)}
        onRemove={() =>
          update((s) => {
            detachSetVideo(s, at, m.hash)
          })
        }
      />
    </div>
  )
}
