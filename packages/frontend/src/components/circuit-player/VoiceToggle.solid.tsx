/** @jsxImportSource @solidjs/web */
// Spoken cues on or off, from the player's top bar.
import { Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles } from '../CircuitPlayer.styles.ts'
import { useStore } from '../../store/useStore.ts'
import Icon from '../Icon.solid.tsx'

export default function VoiceToggle() {
  const on = useStore.select((s) => s.S.spokenCues === true)
  return (
    <button
      type="button"
      class="iconbtn cp-voice"
      aria-pressed={on() ? 'true' : 'false'}
      aria-label="Spoken cues"
      title="Spoken cues"
      onClick={() => {
        const was = on()
        useStore.getState().update((s) => {
          s.spokenCues = !was
        })
      }}
    >
      <Icon name="speaker" />
      <Show when={!on()}>
        <span {...sx('cp-voice-off', styles.cpVoiceOff)} aria-hidden="true" />
      </Show>
    </button>
  )
}
