/** @jsxImportSource @solidjs/web */
import { For, Show, createMemo, createSignal } from 'solid-js'
// Settings → Sound: the sounds of one's own (lib/user-sounds.js), below the built-in ones in the
// sound sheet. Add one from a file (lib/sound-ingest.js trims and checks it and writes the WAV
// every platform plays), tap one to pick it for the slot the sheet is on and hear it, rename or
// remove it. The file goes into the media store like a photo (pending, then up to the server
// that keeps sounds), so the other devices of the account get it too.
import type { MediaRef } from '../lib/domain-types.ts'
import { MediaError } from '../lib/media-ingest.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { mediaStore } from '../lib/media-store.ts'
import { fmtClip } from '../lib/media-refs.ts'
import { unlock, chime } from '../lib/sound.ts'
import {
  soundsOf,
  addSound,
  removeSound,
  setSlot,
  slotChoice,
  nameFromFile,
  SOUNDS_MAX,
  type OwnSound,
  type SoundSlot,
} from '../lib/user-sounds.ts'
import { Section, Row, Button } from './ui.solid.ts'
import Icon from './Icon.solid.tsx'
import { soundErrorText } from './sound-error-copy.ts'
import { sameSession } from '../data/session.solid.ts'

const toast = (m: string) => useUI.getState().toast(m)

const loadIngest = () => import('../lib/sound-ingest.ts')

/** Plays a sound of one's own (or the chime, should its file be missing). */
const previewOwn = (m: MediaRef) => {
  unlock(true)
  chime(true, 'u:' + m.hash)
}

interface OwnSoundsProps {
  slot?: SoundSlot
}

export default function OwnSounds(props: OwnSoundsProps) {
  const S = useStore.select((s) => s.S)
  const update = useStore.getState().update
  const sounds = useStore.select((s) => s.S.sounds)
  const list = createMemo(() => soundsOf({ sounds: sounds() }))
  const slot = () => props.slot ?? 'rest'
  const cur = createMemo(() => slotChoice(S(), slot()))
  const [busy, setBusy] = createSignal(false)
  let file: HTMLInputElement | undefined

  const pickOwn = (e: OwnSound) => {
    update((s) => {
      setSlot(s, slot(), 'u:' + e.id)
    })
    previewOwn(e.m)
  }
  const onFile = async (input: HTMLInputElement) => {
    const f = input.files && input.files[0]
    input.value = ''
    if (!f || busy()) return
    unlock(true)
    const current = sameSession()
    const pickedSlot = slot()
    setBusy(true)
    try {
      const { ingestSoundFile } = await loadIngest()
      const out = await ingestSoundFile(f)
      const media = out.media
      if (!media) throw new MediaError('unreadable')
      if (!current()) return
      await mediaStore.put(media.hash, out.blob, { mime: 'audio/wav', pending: true })
      if (!current()) return
      let id: string | null = null
      update((s) => {
        id = addSound(s, { name: nameFromFile(f.name), m: media })
        if (id) setSlot(s, pickedSlot, 'u:' + id)
      })
      if (id) {
        chime(true, 'u:' + media.hash)
        toast('Added and picked. Tap it any time to hear it.')
      }
    } catch (e) {
      if (current()) toast(soundErrorText(e))
    } finally {
      setBusy(false)
    }
  }
  const remove = (e: OwnSound) => {
    update((s) => {
      removeSound(s, e.id)
    })
    toast('Sound removed.')
  }

  return (
    <Section
      title="Your own sounds"
      footer="Up to 30 seconds, from an MP3, M4A, WAV or OGG file. Silence at either end is trimmed off."
    >
      <For each={list()}>
        {(e) => {
          const on = () => cur() === 'u:' + e.id
          // Picking and removing are two buttons side by side, never one inside the other.
          return (
            <div class="lrow own-snd" data-own-sound={e.id}>
              <button
                type="button"
                class="own-snd-pick"
                onClick={() => pickOwn(e)}
                aria-pressed={on() ? 'true' : 'false'}
              >
                <span class="lrow-i" style={{ '--tint': 'var(--pink)' }}>
                  <Icon name={on() ? 'speaker' : 'play'} />
                </span>
                <span class="lrow-m">
                  <span class="lrow-t">{e.name}</span>
                  <Show when={e.m.dur != null}>
                    <span class="lrow-s">{fmtClip(e.m.dur)}</span>
                  </Show>
                </span>
                <Show when={on()}>
                  <Icon name="check" class="lrow-k" />
                </Show>
              </button>
              <Button
                variant="ghost"
                size="sm"
                icon="trash"
                aria-label={`Remove ${e.name}`}
                title="Remove"
                onClick={() => remove(e)}
              />
            </div>
          )
        }}
      </For>
      <Show when={list().length < SOUNDS_MAX}>
        <Row
          icon={busy() ? 'hourglass' : 'plus'}
          iconTint="var(--pink)"
          title={busy() ? 'Loading…' : 'Add a sound'}
          accessory="none"
          onClick={() => {
            if (!busy()) file?.click()
          }}
        />
      </Show>
      <input
        ref={(el) => (file = el)}
        type="file"
        accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus"
        hidden
        onChange={(e) => void onFile(e.currentTarget)}
        data-own-sound-input
      />
    </Section>
  )
}
