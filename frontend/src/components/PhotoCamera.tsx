// The progress-photo camera (#951): a live view with an earlier photo laid over it, faint, so the
// new one can be framed the same way (same distance, same height, same pose). The overlay sits
// exactly on the camera's frame, which is also the picture that is kept (lib/camera-frame.ts),
// and none of it ends up in the saved photo.
//
// Camera access is getUserMedia: it works in the browser on HTTPS or localhost. Where it is not there or was
// refused, the screen says so and offers the phone's own camera through a file input instead;
// that photo comes back without an overlay, but it still lands on today.
//
// The front camera's live view is mirrored like every camera app's, and the picture kept is
// mirrored the same way: what was on the screen is what is saved. Nothing leaves the device
// here: the picture goes through the same ingest as an added photo (re-encoded, no EXIF).
import { componentStyles } from './PhotoCamera.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './PhotoCamera.styles.ts'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react'
import type { MediaRef } from '../lib/domain-types.ts'
import { fmtDate, todayISO } from '../lib/format.ts'
import { containRect, captureSize, overlayOpacity, captureName } from '../lib/camera-frame.ts'
import { CustomThumb, useMediaUrl } from './CustomMedia.tsx'
import { Button } from './ui.tsx'
import Icon from './Icon.tsx'

const OVERLAY_KEY = 'gym_photo_overlay'
const readOpacity = () => {
  try {
    return overlayOpacity(localStorage.getItem(OVERLAY_KEY) ?? undefined)
  } catch {
    return 0.4
  }
}
const keepOpacity = (v: number) => {
  try {
    localStorage.setItem(OVERLAY_KEY, String(v))
  } catch {
    /* private mode */
  }
}

/** How a getUserMedia failure reads: 'denied' (the person or the browser said no) or 'unavailable'. */
export const cameraError = (e: unknown): 'denied' | 'unavailable' =>
  e != null && typeof e === 'object' && 'name' in e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
    ? 'denied'
    : 'unavailable'

type Rect = ReturnType<typeof containRect>

function Overlay({ m, rect, opacity }: { m: MediaRef; rect: Rect; opacity: number }) {
  const { url } = useMediaUrl(m)
  if (!url || !rect.w) return null
  return (
    <img
      className={'pc-ghost ' + stylex.props(styles.pcGhost).className}
      src={url}
      alt=""
      draggable={false}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, opacity }}
    />
  )
}

/**
 * `photos`: the gallery's photos, newest first (the overlay starts on the first). `onUse(file)`
 * gets the picture kept, as a JPEG File; the camera closes after.
 */
/** A photo the overlay can be laid from (a progressPhotosOf() entry). */
export interface CameraPhoto {
  key: string
  d: string
  m: MediaRef
}

export interface PhotoCameraProps {
  photos?: CameraPhoto[]
  onUse?: (file: Blob) => unknown
  close: () => void
}

type CameraStatus = 'starting' | 'live' | 'denied' | 'unavailable'

export default function PhotoCamera({ photos = [], onUse, close }: PhotoCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [status, setStatus] = useState<CameraStatus>('starting')
  const [shot, setShot] = useState<{ file: Blob; url: string } | null>(null) // once the shutter was pressed
  const [ghost, setGhost] = useState(photos.length ? 0 : -1)
  const [opacity, setOpacity] = useState(readOpacity)
  const [picking, setPicking] = useState(false)
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: 0, h: 0 })
  const [busy, setBusy] = useState(false)

  // The camera, opened again on a flip; stopped on unmount, a flip, or a taken picture.
  useEffect(() => {
    if (shot) return undefined
    let stream: MediaStream | null = null,
      done = false
    setStatus('starting')
    void (async () => {
      const md = globalThis.navigator?.mediaDevices
      if (!md || typeof md.getUserMedia !== 'function') {
        setStatus('unavailable')
        return
      }
      let got: MediaStream
      try {
        got = await md.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1920 } },
          audio: false,
        })
      } catch (e) {
        if (!done) setStatus(cameraError(e))
        return
      }
      stream = got
      if (done) {
        got.getTracks().forEach((tr) => tr.stop())
        return
      }
      const v = videoRef.current
      if (!v) return
      v.srcObject = got
      try {
        await v.play()
      } catch {
        /* autoplay rules: 'playing' below still fires once it runs */
      }
    })()
    return () => {
      done = true
      if (stream) stream.getTracks().forEach((tr) => tr.stop())
      const v = videoRef.current
      if (v) v.srcObject = null
    }
  }, [facing, shot])

  // Where the camera's frame sits on the stage, kept up to date as the stage or the frame changes.
  const measure = useCallback(() => {
    const v = videoRef.current,
      st = stageRef.current
    if (!v || !st) return
    setRect(containRect(v.videoWidth, v.videoHeight, st.clientWidth, st.clientHeight))
  }, [])
  useLayoutEffect(() => {
    const st = stageRef.current
    if (!st || typeof ResizeObserver !== 'function') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(st)
    return () => ro.disconnect()
  }, [measure])

  useEffect(
    () => () => {
      if (shot?.url) URL.revokeObjectURL(shot.url)
    },
    [shot],
  )

  const onPlaying = () => {
    measure()
    setStatus('live')
  }

  const snap = async () => {
    const v = videoRef.current
    if (!v || status !== 'live' || busy) return
    const size = captureSize(v.videoWidth, v.videoHeight)
    if (!size) return
    setBusy(true)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = size.w
      canvas.height = size.h
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      if (facing === 'user') {
        ctx.translate(size.w, 0)
        ctx.scale(-1, 1)
      }
      ctx.drawImage(v, 0, 0, size.w, size.h)
      const blob = await new Promise<Blob | null>((res) => {
        try {
          canvas.toBlob(res, 'image/jpeg', 0.92)
        } catch {
          res(null)
        }
      })
      canvas.width = 0
      canvas.height = 0
      if (!blob) return
      const name = captureName(todayISO())
      const file =
        typeof File === 'function' ? new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() }) : blob
      setShot({ file, url: URL.createObjectURL(blob) })
    } finally {
      setBusy(false)
    }
  }

  const use = async (file: Blob | null | undefined) => {
    if (!file || busy) return
    setBusy(true)
    try {
      await onUse?.(file)
    } finally {
      setBusy(false)
      close()
    }
  }
  const onNativeFile = (ev: ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0]
    ev.target.value = ''
    if (f) void use(f)
  }
  const changeOpacity = (v: unknown) => {
    const o = overlayOpacity(v)
    setOpacity(o)
    keepOpacity(o)
  }

  const ghostPhoto = ghost >= 0 ? photos[ghost] : null
  const failed = status === 'denied' || status === 'unavailable'

  return (
    <div className="mviewer pc" role="dialog" aria-modal="true" aria-label="Take photo">
      <div className="mviewer-bar">
        <button type="button" className="iconbtn" aria-label="Close" onClick={close}>
          <Icon name="xmark" />
        </button>
        <span className="mviewer-count">
          {shot ? 'Keep this one?' : ghostPhoto ? `Line up with ${fmtDate(ghostPhoto.d, true)}` : 'Progress photo'}
        </span>
        {!shot && !failed ? (
          <button
            type="button"
            className="iconbtn"
            aria-label="Switch camera"
            onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
          >
            <Icon name="repeat" />
          </button>
        ) : (
          <span style={{ width: 36 }} />
        )}
      </div>

      <div className={'pc-stage ' + stylex.props(styles.pcStage).className} ref={stageRef} data-swipe-ignore>
        {shot ? (
          <img className="pc-shot" src={shot.url} alt="The photo you just took" />
        ) : failed ? (
          <div className={'pc-msg ' + stylex.props(componentStyles.pcMsg).className}>
            <Icon name="camera" />
            <p>
              {status === 'denied'
                ? 'The camera is switched off for openGym. Allow it in your settings, or use the camera app instead.'
                : 'No live camera here (a browser only offers one on HTTPS). The camera app still works.'}
            </p>
            <Button variant="tinted" icon="camera" onClick={() => fileRef.current?.click()}>
              Use the camera app
            </Button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              className={'pc-video' + (facing === 'user' ? ' mirror' : '')}
              playsInline
              muted
              autoPlay
              onLoadedMetadata={measure}
              onPlaying={onPlaying}
            />
            {ghostPhoto && status === 'live' && <Overlay m={ghostPhoto.m} rect={rect} opacity={opacity} />}
            {status === 'starting' && (
              <div className={'pc-wait ' + stylex.props(styles.pcWait).className} aria-live="polite">
                Waking up the camera…
              </div>
            )}
          </>
        )}
        <input ref={fileRef} type="file" accept="image/*" capture="user" hidden onChange={onNativeFile} />
      </div>

      {shot ? (
        <div className="pc-controls pc-review">
          <Button
            variant="ghost"
            className={'pc-dark ' + stylex.props(styles.pcDark).className}
            disabled={busy}
            onClick={() => setShot(null)}
          >
            Retake
          </Button>
          <Button variant="primary" disabled={busy} onClick={() => use(shot.file)}>
            {busy ? 'Loading…' : 'Use photo'}
          </Button>
        </div>
      ) : (
        !failed && (
          <div className="pc-controls">
            {picking && photos.length > 0 && (
              <div className="pc-picks" role="listbox" aria-label="Overlay">
                <button
                  type="button"
                  role="option"
                  aria-selected={ghost < 0}
                  className={'pc-pick pc-off' + (ghost < 0 ? ' on' : '')}
                  onClick={() => {
                    setGhost(-1)
                    setPicking(false)
                  }}
                >
                  Off
                </button>
                {photos.slice(0, 24).map((p, i) => (
                  <button
                    key={p.key}
                    type="button"
                    role="option"
                    aria-selected={ghost === i}
                    aria-label={fmtDate(p.d, true, true)}
                    className={'pc-pick' + (ghost === i ? ' on' : '')}
                    onClick={() => {
                      setGhost(i)
                      setPicking(false)
                    }}
                  >
                    <CustomThumb ex={{ custom: true, media: p.m }} />
                  </button>
                ))}
              </div>
            )}
            {ghostPhoto && !picking && (
              <label className={'pc-opacity ' + stylex.props(componentStyles.pcOpacity).className}>
                <Icon name="image" />
                <input
                  type="range"
                  min="0.1"
                  max="0.9"
                  step="0.05"
                  value={opacity}
                  onChange={(e) => changeOpacity(e.target.value)}
                  aria-label="Overlay strength"
                />
              </label>
            )}
            <div className={'pc-row ' + stylex.props(styles.pcRow).className}>
              <button
                type="button"
                className={'pc-side' + (picking ? ' on' : '')}
                disabled={!photos.length}
                aria-expanded={picking}
                onClick={() => setPicking((x) => !x)}
              >
                <Icon name="sides" />
                <span>{ghostPhoto ? 'Overlay' : 'No overlay'}</span>
              </button>
              <button
                type="button"
                className="pc-shutter"
                aria-label="Take photo"
                disabled={status !== 'live' || busy}
                onClick={snap}
              />
              <span className="pc-side pc-spacer" aria-hidden="true" />
            </div>
          </div>
        )
      )}
    </div>
  )
}
