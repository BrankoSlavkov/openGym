/** @jsxImportSource @solidjs/web */
import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { sameSession } from '../../data/session.solid.ts'
import type { CueMoment } from '../../lib/domain-types.ts'
import { voiceClipsOf, addVoiceClip, removeVoiceClip, CLIPS_PER_MOMENT, CLIP_SEC } from '../../lib/voice-clips.ts'
import { mediaStore } from '../../lib/media-store.ts'
import { fmtClip } from '../../lib/media-refs.ts'
import { hush } from '../../lib/speech.ts'
import { unlock, chime } from '../../lib/sound.ts'
import { soundErrorText } from '../sound-error-copy.ts'
import { Button, Row, Section } from '../ui.solid.ts'
import Icon from '../Icon.solid.tsx'
import { canRecord, recordType, micErrorText } from './recording-copy.ts'

const toast = (msg: string) => useUI.getState().toast(msg)

/** A moment's clips of your own: play, remove, record one, or pick a file. */
export function MomentClips(props: { moment: CueMoment }) {
  const sounds = useStore.select((s) => s.S.sounds)
  const update = useStore.getState().update
  const clips = createMemo(() => voiceClipsOf({ sounds: sounds() }, props.moment))
  const [busy, setBusy] = createSignal(false)
  const [rec, setRec] = createSignal<{ secs: number } | null>(null) // { secs } while recording
  let file: HTMLInputElement | undefined
  let recorder: MediaRecorder | undefined
  let disposed = false
  onCleanup(() => {
    disposed = true
    stopRec()
  })

  const keep = async (blob: Blob, name: string) => {
    const current = sameSession()
    setBusy(true)
    try {
      const { ingestSoundFile } = await import('../../lib/sound-ingest.ts')
      const { media, blob: wav } = await ingestSoundFile(blob, { maxSec: CLIP_SEC })
      if (!media) throw new Error('An audio file could not be created')
      if (!current()) return
      await mediaStore.put(media.hash, wav, { mime: 'audio/wav', pending: true })
      if (!current()) return
      let id: string | null = null
      update((s) => {
        id = addVoiceClip(s, props.moment, { name, m: media })
      })
      if (id) {
        unlock(true)
        chime(true, 'u:' + media.hash)
        toast('Clip added. It plays instead of the line.')
      }
    } catch (e) {
      if (current()) toast(soundErrorText(e))
    } finally {
      if (!disposed) setBusy(false)
    }
  }
  const onFile = (input: HTMLInputElement) => {
    const f = input.files && input.files[0]
    input.value = ''
    if (f && !busy() && !recorder) {
      void keep(
        f,
        String(f.name || '')
          .replace(/\.[a-z0-9]{2,4}$/i, '')
          .replace(/[_-]+/g, ' ') || 'Clip',
      )
    }
  }
  // Asking for the microphone: a second tap meanwhile starts nothing (the row looks as before).
  let asking = false
  const startRec = async () => {
    if (busy() || recorder || asking) return
    const current = sameSession()
    asking = true
    unlock(true)
    hush()
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (e) {
      asking = false
      if (!disposed && current()) toast(micErrorText(e))
      return
    }
    asking = false
    if (disposed || !current()) {
      stream.getTracks().forEach((x) => x.stop())
      return
    }
    const type = recordType()
    let mr
    try {
      mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined)
    } catch (e) {
      stream.getTracks().forEach((x) => x.stop())
      toast(micErrorText(e))
      return
    }
    const parts: Blob[] = []
    const started = Date.now()
    const tick = setInterval(() => {
      const secs = Math.floor((Date.now() - started) / 1000)
      if (!disposed) setRec({ secs })
      if (secs >= CLIP_SEC || !current()) {
        try {
          mr.stop()
        } catch {
          /* */
        }
      }
    }, 250)
    mr.ondataavailable = (e) => {
      if (e.data && e.data.size) parts.push(e.data)
    }
    mr.onstop = () => {
      clearInterval(tick)
      stream.getTracks().forEach((x) => x.stop())
      recorder = undefined
      if (!disposed) setRec(null)
      if (parts.length && current())
        void keep(new Blob(parts, { type: mr.mimeType || type || 'audio/webm' }), `Recording ${clips().length + 1}`)
    }
    recorder = mr
    setRec({ secs: 0 })
    mr.start()
  }
  const stopRec = () => {
    try {
      recorder?.stop()
    } catch {
      /* */
    }
  }

  const full = () => clips().length >= CLIPS_PER_MOMENT
  return (
    <Section
      title="Your own clips"
      footer={`A clip plays instead of the line. Up to ${CLIPS_PER_MOMENT} here, ${CLIP_SEC} seconds each. Your clips stay yours: they sync to your own devices and are never shared.`}
    >
      <For each={clips()}>
        {(c) => (
          <div class="lrow own-snd" data-voice-clip={c.id}>
            <button
              type="button"
              class="own-snd-pick"
              onClick={() => {
                unlock(true)
                chime(true, 'u:' + c.m.hash)
              }}
            >
              <span class="lrow-i" style={{ '--tint': 'var(--pink)' }}>
                <Icon name="play" />
              </span>
              <span class="lrow-m">
                <span class="lrow-t">{c.name}</span>
                <Show when={c.m.dur != null}>
                  <span class="lrow-s">{fmtClip(c.m.dur)}</span>
                </Show>
              </span>
            </button>
            <Button
              variant="ghost"
              size="sm"
              icon="trash"
              aria-label={`Remove ${c.name}`}
              title="Remove"
              onClick={() => {
                update((s) => {
                  removeVoiceClip(s, c.id)
                })
                toast('Clip removed.')
              }}
            />
          </div>
        )}
      </For>
      <Show when={!full() && canRecord()}>
        <Show
          when={rec()}
          fallback={
            <Row
              icon={busy() ? 'hourglass' : 'mic'}
              iconTint="var(--red)"
              title={busy() ? 'Loading…' : 'Record a clip'}
              onClick={() => void startRec()}
            />
          }
        >
          {(recording) => (
            <Row
              icon="stop"
              iconTint="var(--red)"
              title="Stop recording"
              subtitle={`${recording().secs} of ${CLIP_SEC} seconds`}
              class="voice-rec"
              onClick={stopRec}
            />
          )}
        </Show>
      </Show>
      {/* Your own voice from somewhere else, or someone else's (beta 11-08): any audio file this
        device decodes, cut to CLIP_SEC and kept like a recording. RepLedger ships no voices of its own. */}
      <Show when={!full() && !rec()}>
        <Row
          icon="folder"
          iconTint="var(--pink)"
          title="Pick an audio file"
          subtitle="MP3, M4A, WAV, AAC or OGG. Yours, or a friend’s with their OK."
          onClick={() => {
            if (!busy()) file?.click()
          }}
        />
      </Show>
      <input
        ref={(el) => (file = el)}
        type="file"
        accept="audio/*,audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/ogg,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus"
        hidden
        onChange={(e) => onFile(e.currentTarget)}
        data-voice-clip-input
      />
    </Section>
  )
}
