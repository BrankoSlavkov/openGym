/** @jsxImportSource @solidjs/web */
import { For, createSignal } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { listVoices, pickedVoice, setPickedVoice, voiceLabel } from '../../lib/speech.ts'
import { sampleCue } from '../../lib/spoken-cues.ts'
import { sampleLine } from '../../lib/voice-styles.ts'
import { Button, Row, Section } from '../ui.solid.ts'
import { sayIt } from './voice-preview.ts'

export type Voices = Awaited<ReturnType<typeof listVoices>>

export function VoiceSheet(props: { close: () => void; voices: Voices; onPick: (id: string) => void }) {
  const [cur, setCur] = createSignal(pickedVoice)
  const pick = (id: string) => {
    setPickedVoice(id)
    setCur(id)
    props.onPick(id)
    sayIt(sampleLine(useStore.getState().S) || sampleCue(useStore.getState().S.unit), { voice: id })
  }
  return (
    <>
      <h3>Voice</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Tap one to hear it. The voices are your device’s own.
      </div>
      <Section
        footer={
          props.voices.length ? null : 'No other voices for this language here. Your device’s settings can add more.'
        }
      >
        <Row
          icon={cur() ? 'play' : 'speaker'}
          iconTint="var(--teal)"
          title="Default voice"
          accessory={!cur() ? 'check' : 'none'}
          onClick={() => pick('')}
        />
        <For each={props.voices}>
          {(v) => (
            <Row
              icon={cur() === v.id ? 'speaker' : 'play'}
              iconTint="var(--teal)"
              title={voiceLabel(v)}
              subtitle={
                [
                  v.quality === 'premium' ? 'Premium' : v.quality === 'enhanced' ? 'Enhanced' : null,
                  v.online ? 'Needs internet' : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || null
              }
              accessory={cur() === v.id ? 'check' : 'none'}
              onClick={() => pick(v.id)}
            />
          )}
        </For>
      </Section>
      <div style={{ height: '14px' }} />
      <Button variant="primary" onClick={props.close}>
        Done
      </Button>
    </>
  )
}
