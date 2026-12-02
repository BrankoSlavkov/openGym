/** Why the microphone could not be used, as a sentence. */
export function micErrorText(e: unknown) {
  if (e && typeof e === 'object' && 'name' in e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'))
    return 'The microphone is off for RepLedger. Allow microphone access in your browser settings and try again.'
  return 'No microphone here. Pick a file instead.'
}

/** The MediaRecorder type this browser can write, or '' for its default. */
export function recordType(MR: Pick<typeof MediaRecorder, 'isTypeSupported'> | undefined = globalThis.MediaRecorder) {
  if (!MR || typeof MR.isTypeSupported !== 'function') return ''
  return (
    ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((x) => {
      try {
        return MR.isTypeSupported(x)
      } catch {
        return false
      }
    }) || ''
  )
}
export const canRecord = () =>
  typeof globalThis.MediaRecorder === 'function' &&
  typeof navigator !== 'undefined' &&
  typeof navigator.mediaDevices?.getUserMedia === 'function'
