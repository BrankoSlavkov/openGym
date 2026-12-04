/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, Match, onSettled, Show, Switch, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { MediaRef } from '../lib/domain-types.ts'
import { fmtDate, todayISO } from '../lib/format.ts'
import { containRect, captureSize, overlayOpacity, captureName } from '../lib/camera-frame.ts'
import { sx } from '../solid/sx.ts'
import { Button } from './ui.solid.ts'
import Icon from './Icon.solid.tsx'
import { componentStyles, styles } from './PhotoCamera.styles.ts'
import CameraOverlayControls from './photo-camera/CameraOverlayControls.solid.tsx'
import CameraOverlay from './photo-camera/CameraOverlay.solid.tsx'
import { createCameraStream, type CameraStatus } from './photo-camera/create-camera-stream.solid.ts'

const OVERLAY_KEY = 'gym_photo_overlay'
const readOpacity = () => {
  try {
    return overlayOpacity(localStorage.getItem(OVERLAY_KEY) ?? undefined)
  } catch {
    return 0.4
  }
}

type Rect = ReturnType<typeof containRect>

export interface CameraPhoto {
  key: string
  d: string
  m: MediaRef
}

interface PhotoCameraProps {
  /** Newest first, so the overlay starts on the latest photo. */
  photos?: CameraPhoto[]
  onUse?: (file: Blob) => unknown
  close: () => void
}

export default function PhotoCamera(props: PhotoCameraProps) {
  let video: HTMLVideoElement | undefined
  let stage: HTMLDivElement | undefined
  let fileInput: HTMLInputElement | undefined
  let closed = false
  const photos = createMemo(() => props.photos ?? [])
  const [facing, setFacing] = createSignal<'user' | 'environment'>('user')
  const [status, setStatus] = createSignal<CameraStatus>('starting')
  const [shot, setShot] = createSignal<{ file: Blob; url: string } | null>(null)
  const [ghost, setGhost] = createSignal(untrack(() => (photos().length ? 0 : -1)))
  const [picking, setPicking] = createSignal(false)
  const [opacity, setOpacity] = createSignal(readOpacity())
  const [rect, setRect] = createSignal<Rect>({ x: 0, y: 0, w: 0, h: 0 })
  const [busy, setBusy] = createSignal(false)
  const ghostPhoto = createMemo(() => photos()[ghost()])
  const failed = createMemo(() => status() === 'denied' || status() === 'unavailable')

  const liveFacing = createMemo(() => (shot() ? null : facing()))
  const stopCamera = createCameraStream(liveFacing, () => video, setStatus)

  const measure = () => {
    if (video && stage) setRect(containRect(video.videoWidth, video.videoHeight, stage.clientWidth, stage.clientHeight))
  }
  onSettled(() => {
    const observer = stage && typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    if (observer && stage) observer.observe(stage)
    return () => {
      closed = true
      observer?.disconnect()
    }
  })
  createEffect(shot, (picture) => {
    if (picture) return () => URL.revokeObjectURL(picture.url)
  })

  const close = () => {
    closed = true
    stopCamera()
    props.close()
  }
  const onPlaying = () => {
    measure()
    setStatus('live')
  }

  const snap = async () => {
    if (!video || status() !== 'live' || busy()) return
    const size = captureSize(video.videoWidth, video.videoHeight)
    if (!size) return
    setBusy(true)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = size.w
      canvas.height = size.h
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      if (facing() === 'user') {
        ctx.translate(size.w, 0)
        ctx.scale(-1, 1)
      }
      ctx.drawImage(video, 0, 0, size.w, size.h)
      const blob = await new Promise<Blob | null>((res) => {
        try {
          canvas.toBlob(res, 'image/jpeg', 0.92)
        } catch {
          res(null)
        }
      })
      canvas.width = 0
      canvas.height = 0
      if (!blob || closed) return
      const name = captureName(todayISO())
      const file =
        typeof File === 'function' ? new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() }) : blob
      setShot({ file, url: URL.createObjectURL(blob) })
    } finally {
      if (!closed) setBusy(false)
    }
  }

  const use = async (file: Blob | undefined) => {
    if (!file || busy()) return
    setBusy(true)
    try {
      await props.onUse?.(file)
    } finally {
      if (!closed) {
        setBusy(false)
        close()
      }
    }
  }
  const onNativeFile: JSX.EventHandler<HTMLInputElement, Event> = (ev) => {
    const f = ev.currentTarget.files?.[0]
    ev.currentTarget.value = ''
    if (f) void use(f)
  }
  const changeOpacity = (value: string) => {
    const next = overlayOpacity(value)
    setOpacity(next)
    try {
      localStorage.setItem(OVERLAY_KEY, String(next))
    } catch {
      /* private mode */
    }
  }

  return (
    <div class="mviewer pc" role="dialog" aria-modal="true" aria-label="Take photo">
      <div class="mviewer-bar">
        <button type="button" class="iconbtn" aria-label="Close" onClick={close}>
          <Icon name="xmark" />
        </button>
        <span class="mviewer-count">
          {shot()
            ? 'Keep this one?'
            : ghostPhoto()
              ? `Line up with ${fmtDate(ghostPhoto()?.d, true)}`
              : 'Progress photo'}
        </span>
        <Show when={!shot() && !failed()} fallback={<span style={{ width: '36px' }} />}>
          <button
            type="button"
            class="iconbtn"
            aria-label="Switch camera"
            onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
          >
            <Icon name="repeat" />
          </button>
        </Show>
      </div>
      <div {...sx('pc-stage', styles.pcStage)} ref={(el) => (stage = el)} data-swipe-ignore>
        <Switch
          fallback={
            <>
              <video
                ref={(el) => (video = el)}
                class={['pc-video', facing() === 'user' && 'mirror']}
                playsinline
                muted
                autoplay
                onLoadedMetadata={measure}
                onPlaying={onPlaying}
              />
              <Show when={status() === 'live' && ghostPhoto()}>
                {(photo) => <CameraOverlay m={photo().m} rect={rect()} opacity={opacity()} />}
              </Show>
              <Show when={status() === 'starting'}>
                <div {...sx('pc-wait', styles.pcWait)} aria-live="polite">
                  Waking up the camera…
                </div>
              </Show>
            </>
          }
        >
          <Match when={shot()}>
            {(picture) => <img class="pc-shot" src={picture().url} alt="The photo you just took" />}
          </Match>
          <Match when={failed()}>
            <div {...sx('pc-msg', componentStyles.pcMsg)}>
              <Icon name="camera" />
              <p>
                {status() === 'denied'
                  ? 'The camera is switched off for RepLedger. Allow it in your settings, or use the camera app instead.'
                  : 'No live camera here (a browser only offers one on HTTPS). The camera app still works.'}
              </p>
              <Button variant="tinted" icon="camera" onClick={() => fileInput?.click()}>
                Use the camera app
              </Button>
            </div>
          </Match>
        </Switch>
        <input
          ref={(el) => (fileInput = el)}
          type="file"
          accept="image/*"
          capture="user"
          hidden
          onChange={onNativeFile}
        />
      </div>
      <Show
        when={shot()}
        fallback={
          <Show when={!failed()}>
            <CameraOverlayControls
              photos={photos()}
              ghost={ghost()}
              opacity={opacity()}
              choosing={picking()}
              togglePicker={() => setPicking((open) => !open)}
              choose={(index) => {
                setGhost(index)
                setPicking(false)
              }}
              changeOpacity={changeOpacity}
              canSnap={status() === 'live' && !busy()}
              snap={snap}
            />
          </Show>
        }
      >
        {(picture) => (
          <div class="pc-controls pc-review">
            <Button
              variant="ghost"
              class={sx('pc-dark', styles.pcDark).class}
              disabled={busy()}
              onClick={() => setShot(null)}
            >
              Retake
            </Button>
            <Button variant="primary" disabled={busy()} onClick={() => use(picture().file)}>
              {busy() ? 'Loading…' : 'Use photo'}
            </Button>
          </div>
        )}
      </Show>
    </div>
  )
}
