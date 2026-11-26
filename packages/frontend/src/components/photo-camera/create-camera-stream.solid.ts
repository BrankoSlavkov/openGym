/** @jsxImportSource @solidjs/web */
import { createEffect } from 'solid-js'

export const cameraError = (e: unknown): 'denied' | 'unavailable' =>
  e != null && typeof e === 'object' && 'name' in e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
    ? 'denied'
    : 'unavailable'

export type CameraStatus = 'starting' | 'live' | 'denied' | 'unavailable'

/** Attach one live stream at a time and release it even if permission arrives after closing. */
export function createCameraStream(
  liveFacing: () => 'user' | 'environment' | null,
  video: () => HTMLVideoElement | undefined,
  setStatus: (status: CameraStatus) => void,
) {
  let stopCamera: (() => void) | undefined
  let closed = false
  createEffect(liveFacing, (facingMode) => {
    if (!facingMode || closed) return
    let stream: MediaStream | undefined
    let target: HTMLVideoElement | undefined
    let done = false
    const stop = () => {
      if (done) return
      done = true
      stream?.getTracks().forEach((track) => track.stop())
      if (target) target.srcObject = null
    }
    stopCamera = stop
    setStatus('starting')
    void (async () => {
      const md = globalThis.navigator?.mediaDevices
      if (!md || typeof md.getUserMedia !== 'function') {
        setStatus('unavailable')
        return
      }
      try {
        stream = await md.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1920 }, height: { ideal: 1920 } },
          audio: false,
        })
      } catch (e) {
        if (!done) setStatus(cameraError(e))
        return
      }
      if (done) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      target = video()
      if (!target) {
        stop()
        return
      }
      target.srcObject = stream
      try {
        await target.play()
      } catch {
        /* The playing event still fires once autoplay is allowed. */
      }
    })()
    return stop
  })

  return () => {
    closed = true
    stopCamera?.()
  }
}
