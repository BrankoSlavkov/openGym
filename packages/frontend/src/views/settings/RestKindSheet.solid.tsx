/** @jsxImportSource @solidjs/web */
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { For, Show, createMemo } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { unlock, chime } from '../../lib/sound.ts'
import { REST_SOUND_IDS } from '../../lib/rest-sounds.ts'
import {
  slotChoice,
  kindChoice,
  setKindSound,
  soundsOf,
  type RestKind,
  type SoundSource,
} from '../../lib/user-sounds.ts'
import { Section, Row, Button } from '../../components/ui.solid.ts'
import { REST_SOUND_LABEL, REST_KIND_COPY, soundName } from './rest-sound-copy.ts'

const playChoice = (S: SoundSource, id: string) => {
  unlock(true)
  const own = typeof id === 'string' && id.startsWith('u:') ? soundsOf(S).find((e) => 'u:' + e.id === id) : null
  chime(true, own ? 'u:' + own.m.hash : id)
}
export function RestKindSheet(props: { kind: RestKind; close: () => void }) {
  const S = useStore.select((s) => s.S)
  const own = createMemo(() => kindChoice(S(), props.kind))
  const rest = createMemo(() => slotChoice(S(), 'rest'))
  const savedSounds = useStore.select((s) => s.S.sounds)
  const sounds = createMemo(() => soundsOf({ sounds: savedSounds() }))
  const set = (v: string | null) => {
    useStore.getState().update((s) => {
      setKindSound(s, props.kind, v)
    })
    playChoice(useStore.getState().S, v == null ? rest() : v)
  }
  return (
    <>
      <h3>{REST_KIND_COPY[props.kind][0]}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Tap one to hear it.
      </div>
      <Section>
        <Row
          icon={own() ? 'play' : 'speaker'}
          iconTint="var(--pink)"
          title={`Same as the rest (${soundName(S(), rest())})`}
          accessory={own() ? 'none' : 'check'}
          onClick={() => set(null)}
        />
        <For each={REST_SOUND_IDS}>
          {(id) => (
            <Row
              icon={own() === id ? 'speaker' : 'play'}
              iconTint="var(--pink)"
              title={REST_SOUND_LABEL[id]}
              accessory={own() === id ? 'check' : 'none'}
              onClick={() => set(id)}
            />
          )}
        </For>
      </Section>
      <Show when={sounds().length > 0}>
        <Section title="Your own sounds">
          <For each={sounds()}>
            {(e) => (
              <Row
                icon={own() === 'u:' + e.id ? 'speaker' : 'play'}
                iconTint="var(--pink)"
                title={e.name}
                accessory={own() === 'u:' + e.id ? 'check' : 'none'}
                onClick={() => set('u:' + e.id)}
              />
            )}
          </For>
        </Section>
      </Show>
      <div style={{ height: '14px' }} />
      <Button variant="primary" onClick={props.close}>
        Done
      </Button>
    </>
  )
}
export const restKindSheet = (kind: RestKind) => openSolidSheet((close) => <RestKindSheet kind={kind} close={close} />)
