/** @jsxImportSource @solidjs/web */
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { For, Show, createMemo, createSignal } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { unlock, chime } from '../../lib/sound.ts'
import { REST_SOUND_IDS, type RestSoundId } from '../../lib/rest-sounds.ts'
import { setSlot, slotChoice, toneFor, kindChoice, REST_KINDS, type SoundSlot } from '../../lib/user-sounds.ts'
import OwnSounds from '../../components/OwnSounds.solid.tsx'
import { Section, Row, Segmented, Button } from '../../components/ui.solid.ts'
import { REST_SOUND_LABEL, REST_SOUND_HINT, REST_KIND_COPY, soundName } from './rest-sound-copy.ts'
import { restKindSheet } from './RestKindSheet.solid.tsx'

// Settings → Sound (#306): every end-of-rest sound, each played as it is picked so you hear it
// before the next rest does. The sheet stays open for the next one; Done closes it. Stored as
// S.restSound, with S.classicChime kept for an app from before (lib/rest-sounds.js restSoundOf).
export function pickRestSound(id: RestSoundId, slot: SoundSlot = 'rest') {
  unlock(true)
  useStore.getState().update((s) => {
    setSlot(s, slot, id)
  })
  chime(true, id)
}
// Two slots (v1.4.5): the end of a rest, and the end of a timed hold, which follows the rest until
// it is given a sound of its own. Each can be a built-in sound or one of your own (components/
// OwnSounds.solid.tsx, lib/user-sounds.js).
export function RestSoundSheet(props: { close: () => void }) {
  const S = useStore.select((s) => s.S)
  const [slot, setSlotShown] = createSignal<SoundSlot>('rest')
  const cur = createMemo(() => slotChoice(S(), slot()))
  const holdOwn = createMemo(() => slot() === 'hold' && S().holdSound != null && S().holdSound !== '')
  return (
    <>
      <h3>Sound</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Tap one to hear it.
      </div>
      <div style={{ 'margin-bottom': '12px' }}>
        <Segmented
          value={slot()}
          onChange={setSlotShown}
          options={[
            { value: 'rest', label: 'End of a rest' },
            { value: 'hold', label: 'End of a hold' },
          ]}
        />
      </div>
      <Section>
        <Show when={slot() === 'hold'}>
          <Row
            icon={!holdOwn() ? 'speaker' : 'play'}
            iconTint="var(--pink)"
            title="Same as the rest"
            accessory={!holdOwn() ? 'check' : 'none'}
            onClick={() => {
              useStore.getState().update((s) => {
                delete s.holdSound
              })
              unlock(true)
              chime(true, toneFor(useStore.getState().S, 'rest'))
            }}
          />
        </Show>
        <For each={REST_SOUND_IDS}>
          {(id) => {
            const on = () => id === cur() && (slot() === 'rest' || holdOwn())
            return (
              <Row
                icon={on() ? 'speaker' : 'play'}
                iconTint="var(--pink)"
                title={REST_SOUND_LABEL[id]}
                subtitle={REST_SOUND_HINT[id] || null}
                accessory={on() ? 'check' : 'none'}
                onClick={() => pickRestSound(id, slot())}
              />
            )
          }}
        </For>
      </Section>
      <OwnSounds slot={slot()} />
      <Show when={slot() === 'rest'}>
        <RestKindSounds />
      </Show>
      <div style={{ height: '14px' }} />
      <Button variant="primary" onClick={props.close}>
        Done
      </Button>
    </>
  )
}
export const restSoundSheet = () => openSolidSheet((close) => <RestSoundSheet close={close} />)

// The kinds of rest, each following the rest sound until given one of its own (RestKindSheet.solid.tsx).
function RestKindSounds() {
  const S = useStore.select((s) => s.S)
  return (
    <Section
      title="A sound for each kind of rest"
      footer="Know from your pocket whether to stay put, go back to the top of the superset or move on."
    >
      <For each={REST_KINDS}>
        {(k) => {
          const own = createMemo(() => kindChoice(S(), k))
          return (
            <Row
              icon="bell"
              iconTint="var(--pink)"
              title={REST_KIND_COPY[k][0]}
              subtitle={own() ? REST_KIND_COPY[k][1] : `Same as the rest (${soundName(S(), slotChoice(S(), 'rest'))})`}
              value={own() ? soundName(S(), own() ?? '') : null}
              accessory="chevron"
              onClick={() => restKindSheet(k)}
            />
          )
        }}
      </For>
    </Section>
  )
}
