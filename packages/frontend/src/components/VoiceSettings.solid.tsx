/** @jsxImportSource @solidjs/web */
import { For, createMemo, createSignal, onSettled } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { sx } from '../solid/sx.ts'
import { componentStyles, styles } from './VoiceSettings.styles.ts'
import {
  listVoices,
  pickedVoice,
  voiceLabel,
  voiceOpts,
  speak,
  speechSupported,
  speechRateNum,
  speechPitchNum,
  setSpeechRate,
  setSpeechPitch,
  SPEECH_MIN,
  SPEECH_MAX,
} from '../lib/speech.ts'
import { sampleCue } from '../lib/spoken-cues.ts'
import { MOMENTS, MOMENT_COPY, STYLE_IDS, STYLE_COPY, cueStyleOf, sampleLine } from '../lib/voice-styles.ts'
import { CLIP_SEC } from '../lib/voice-clips.ts'
import type { AppState, CueStyle } from '../lib/domain-types.ts'
import { Row, Section, Slider } from './ui.solid.ts'
import Icon from './Icon.solid.tsx'
import { VoiceSheet, type Voices } from './voice-settings/VoiceSheet.solid.tsx'
import { momentSheet } from './voice-settings/MomentSheet.solid.tsx'
import { momentSummary } from './voice-settings/moment-summary.ts'
import { sayIt } from './voice-settings/voice-preview.ts'

const fmtX = (n: number) => `${Math.round(n * 100) / 100}×`

function createVoices() {
  const [voices, setVoices] = createSignal<Voices | null>(null)
  onSettled(() => {
    let gone = false
    listVoices().then(
      (v) => {
        if (!gone) setVoices(v)
      },
      () => {
        if (!gone) setVoices([])
      },
    )
    return () => {
      gone = true
    }
  })
  return voices
}

/** A row with a slider under its title: speed or pitch, 0.5× to 2×. */
function SliderRow(props: {
  icon: string
  title: string
  value: number
  set: (state: AppState, value: number) => void
  low: string
  high: string
}) {
  const update = useStore.getState().update
  return (
    <div class="lrow voice-sld">
      <span class="lrow-i" style={{ '--tint': 'var(--teal)' }}>
        <Icon name={props.icon} />
      </span>
      <span class="lrow-m">
        <span {...sx('voice-sld-h', componentStyles.voiceSldH)}>
          <span class="lrow-t">{props.title}</span>
          <span class="lrow-v">{fmtX(props.value)}</span>
        </span>
        <Slider
          value={props.value}
          min={SPEECH_MIN}
          max={SPEECH_MAX}
          step={0.05}
          ariaLabel={props.title}
          ariaValueText={fmtX(props.value)}
          onChange={(v) =>
            update((s) => {
              props.set(s, v)
            })
          }
          onEnd={() => sayIt(sampleCue(useStore.getState().S.unit))}
        />
        <span {...sx('voice-sld-ends', styles.voiceSldEnds)} aria-hidden="true">
          <span>{props.low}</span>
          <span>{props.high}</span>
        </span>
      </span>
    </div>
  )
}

export default function VoiceSettings() {
  const S = useStore.select((s) => s.S)
  const update = useStore.getState().update
  const voices = createVoices()
  const style = createMemo(() => cueStyleOf(S()))
  const [cur, setCur] = createSignal(pickedVoice)
  const curVoiceLabel = createMemo(() => {
    const voice = voices()?.find((v) => v.id === cur())
    return voice ? voiceLabel(voice) : 'Default voice'
  })
  const pickStyle = (id: CueStyle) => {
    update((s) => {
      s.cueStyle = id
    })
    const after = { ...useStore.getState().S, cueStyle: id }
    sayIt(sampleLine(after))
  }
  // Shown in full even where nothing can speak (this browser): the lines and clips sync to the
  // devices that can, and the footer says why nothing is heard here.
  const footer = () =>
    !speechSupported()
      ? 'This browser can’t speak. Try another one.'
      : S().spokenCues === true
        ? null
        : 'Spoken cues are off. Switch them on in Timer alerts to hear any of this in a workout.'
  return (
    <>
      <Section footer={footer()}>
        <Row
          icon="personCircle"
          iconTint="var(--teal)"
          title="Voice"
          value={curVoiceLabel()}
          accessory="chevron"
          onClick={() => {
            const choices = voices()
            if (choices) openSolidSheet((close) => <VoiceSheet close={close} voices={choices} onPick={setCur} />)
          }}
        />
        <SliderRow
          icon="gauge"
          title="Speed"
          value={speechRateNum(S())}
          set={setSpeechRate}
          low="Slower"
          high="Faster"
        />
        <SliderRow
          icon="speaker"
          title="Pitch"
          value={speechPitchNum(S())}
          set={setSpeechPitch}
          low="Lower"
          high="Higher"
        />
        <Row
          icon="play"
          iconTint="var(--green)"
          title="Try it"
          onClick={() => {
            sayIt(sampleCue(S().unit))
            void speak(sampleLine(S()), { ...voiceOpts(S()) })
          }}
        />
      </Section>
      <Section title="Style" footer="Only the words change. The voice is always one of your device’s own.">
        <For each={STYLE_IDS}>
          {(id) => (
            <Row
              icon="chat"
              iconTint="var(--teal)"
              title={STYLE_COPY[id][0]}
              subtitle={STYLE_COPY[id][1]}
              accessory={style() === id ? 'check' : 'none'}
              onClick={() => pickStyle(id)}
            />
          )}
        </For>
      </Section>
      {/* Where your own voice goes in (beta 11-08: "upload my own voice, or a file"): said
        up front, since the clips sit one tap down, in each moment's sheet. */}
      <Section
        title="Moments"
        footer={
          <>
            {`Tap a moment to record your own voice for it or pick an audio file, up to ${CLIP_SEC} seconds.`} Your next
            set is still said first when a rest starts. The count of a hold stays a count.
          </>
        }
      >
        <For each={MOMENTS}>
          {(m) => (
            <Row
              icon="bell"
              iconTint="var(--orange)"
              title={MOMENT_COPY[m]}
              subtitle={momentSummary(S(), m)}
              accessory="chevron"
              onClick={() => momentSheet(m)}
            />
          )}
        </For>
      </Section>
    </>
  )
}
