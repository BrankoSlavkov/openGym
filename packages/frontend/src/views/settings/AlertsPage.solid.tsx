/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import { unlock, playOnSilentSupported, appleTouchDevice } from '../../lib/sound.ts'
import { restSoundOf } from '../../lib/rest-sounds.ts'
import { slotSound } from '../../lib/user-sounds.ts'
import { speak, speechSupported, voiceOpts } from '../../lib/speech.ts'
import { STYLE_COPY, cueStyleOf } from '../../lib/voice-styles.ts'
import { sampleCue } from '../../lib/spoken-cues.ts'
import { Section, Row, Switch } from '../../components/ui.solid.ts'
import { REST_SOUND_LABEL } from './rest-sound-copy.ts'
import { restSoundSheet } from '../../components/sheets/settings-sheets-lazy.ts'
import { nav } from '../../lib/nav.ts'
import { useStore } from '../../store/useStore.ts'
import { vibrateSupported } from '../../lib/sound.ts'

// Settings → Timer alerts.
export default function AlertsPage() {
  const S = useStore.select((s) => s.S)
  const update = useStore.getState().update
  const canVibrate = vibrateSupported()
  const iPhone = appleTouchDevice()
  return (
    <>
      <Section title="When a rest ends">
        <Row icon="speaker" iconTint="var(--pink)" title="Play a sound">
          {/* Turning the sound on is a tap: unlock the audio context now so a timer that ends
                before the next set check can already sound (iOS, #152). */}
          <Switch
            checked={!!S().sound}
            onChange={(v) => {
              if (v) unlock(true)
              update((s) => {
                s.sound = v
              })
            }}
          />
        </Row>
        {/* The chime that replaced the original three beeps (Discord: "too quiet under music")
              is not an improvement for everyone: louder is a cost with headphones or in a quiet
              room, and some want a sound that feels like theirs (#306). The chime by default; the
              sheet plays each one as you tap it (restSoundSheet). */}
        <Show when={S().sound}>
          <Row
            icon="speaker"
            iconTint="var(--pink)"
            title="Sound"
            value={slotSound(S(), 'rest')?.name || REST_SOUND_LABEL[restSoundOf(S())]}
            accessory="chevron"
            onClick={restSoundSheet}
          />
        </Show>
        {/* iOS only (WebKit's audio-session API, iOS 17+): with it off the ring/silent switch
              mutes the timer. On, in Safari the phone treats the timer like a music player
              (exclusive, and the music app is not told it may resume), so it is a choice, off by
              default (lib/sound.ts setPlayOnSilent). */}
        <Show when={S().sound && playOnSilentSupported()}>
          <Row
            icon="speaker"
            iconTint="var(--orange)"
            title="Play even on silent"
            subtitle={
              <>
                Music playing on this phone stops during a workout and does not resume by itself.
                <br />
                iPhone only
              </>
            }
          >
            <Switch
              checked={!!S().soundOnSilent}
              onChange={(v) =>
                update((s) => {
                  s.soundOnSilent = v
                })
              }
            />
          </Row>
        </Show>
      </Section>
      {/* The buzz at the end of a rest or a hold and on a set tick, on its own switch like the
            sound (Discord, asierlama). iOS has no navigator.vibrate: the row stays, greyed out,
            and says so, instead of an iPhone user looking for a setting that is not there. */}
      <Section
        footer={!canVibrate && iPhone ? 'iPhone doesn’t let RepLedger vibrate. A sound or a flash does the job.' : null}
      >
        <Row
          icon="vibrate"
          iconTint="var(--indigo)"
          title="Vibrate"
          class={canVibrate ? '' : 'dis'}
          subtitle={canVibrate ? null : iPhone ? 'Not on iPhone' : 'Not supported in this browser.'}
        >
          <Switch
            checked={canVibrate && S().vibrate !== false}
            disabled={!canVibrate}
            onChange={(v) =>
              update((s) => {
                s.vibrate = v
              })
            }
          />
        </Row>
        <Row icon="sun" iconTint="var(--yellow)" title="Flash the screen">
          <Switch
            checked={!!S().timerFlash}
            onChange={(v) =>
              update((s) => {
                s.timerFlash = v
              })
            }
          />
        </Row>
      </Section>
      {/* Spoken cues (lib/spoken-cues.js): the next set as a rest starts, "10 seconds", "Rest is
            over" and the count of a hold, in the browser's voice. Off by default. */}
      {/* No group title: it only repeated the switch's own "Spoken cues" (1.4.5 features pass). */}
      <Section
        footer={
          speechSupported()
            ? 'Only while the app is on screen. Music turns down for a moment, it never stops.'
            : 'This browser can’t speak. Try another one.'
        }
      >
        <Row
          icon="chat"
          iconTint="var(--teal)"
          title="Spoken cues"
          class={speechSupported() ? '' : 'dis'}
          subtitle="Says your next set, “10 seconds” and “Rest is over”, and counts holds down."
        >
          <Switch
            aria-label="Spoken cues"
            checked={S().spokenCues === true}
            disabled={!speechSupported()}
            onChange={(v) => {
              update((s) => {
                s.spokenCues = v
              })
              if (v) void speak(sampleCue(S().unit), voiceOpts(S()))
            }}
          />
        </Row>
        {/* Settings → Timer alerts → Voice (components/VoiceSettings.jsx, v1.4.5): the voice,
              speed and pitch, a style, and lines and clips of your own per moment. */}
        <Show when={S().spokenCues === true}>
          <Row
            icon="chat"
            iconTint="var(--teal)"
            title="Voice"
            value={STYLE_COPY[cueStyleOf(S())][0]}
            accessory="chevron"
            onClick={() => nav('/settings/voice')}
          />
        </Show>
      </Section>
    </>
  )
}
