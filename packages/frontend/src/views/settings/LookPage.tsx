/** @jsxImportSource @solidjs/web */
import { useStore } from '../../store/useStore.ts'
import { isOn } from '../../lib/modules.ts'
import { Show } from 'solid-js'
import { setRecoveryHint } from '../../lib/recovery-hint.ts'
import { figureOf } from '../../lib/exercises.ts'
import { DEMO } from '../../lib/demo.ts'
import { accentLabel } from '../../lib/accent-label.ts'
import Icon from '../../components/Icon.solid.tsx'
import { StreakIconRows } from '../../components/StreakIconRows.solid.tsx'
import { StreakRuleRows } from '../../components/StreakRule.solid.tsx'
import DisplayRows from '../../components/DisplayRows.solid.tsx'
import { Section, Row, Switch, Segmented } from '../../components/ui.solid.ts'
import { AccentSwatches } from './AccentSwatches.solid.tsx'

// Settings → Look & Home.
export default function LookPage() {
  const activityStreak = useStore.select((s) => s.S.activityStreak)
  const body = useStore.select((s) => s.S.body)
  const connStatus = useStore.select((s) => s.S.connStatus)
  const homeMuscleSets = useStore.select((s) => s.S.homeMuscleSets)
  const icons = useStore.select((s) => s.S.icons)
  const monthlyChallenges = useStore.select((s) => s.S.monthlyChallenges)
  const recap = useStore.select((s) => s.S.recap)
  const recoveryHint = useStore.select((s) => s.S.recoveryHint)
  const recoveryStreak = useStore.select((s) => s.S.recoveryStreak)
  const showWeightCard = useStore.select((s) => s.S.showWeightCard)
  const theme = useStore.select((s) => s.S.theme)
  const accent = useStore.select(({ S }) => accentLabel(S))
  const figure = useStore.select(({ S }) => figureOf(S))
  const motivation = useStore.select(({ S }) => isOn(S, 'motivation'))
  const bodyOn = useStore.select(({ S }) => isOn(S, 'body'))
  const healthOn = useStore.select(({ S }) => isOn(S, 'health'))
  const update = useStore.getState().update
  const user = useStore.select((s) => s.user)
  return (
    <>
      <Section footer={DEMO || !user() ? undefined : 'synced with your profile'}>
        <Row icon="moon" iconTint="var(--indigo)" title="Theme">
          <Segmented
            class="seg-inline"
            options={[
              { value: 'dark', icon: 'moon', label: 'Dark' },
              { value: 'light', icon: 'sun', label: 'Light' },
              { value: 'system', icon: 'gear', label: 'System' },
            ]}
            value={theme() || 'dark'}
            onChange={(v) =>
              update((s) => {
                s.theme = v
              })
            }
          />
        </Row>
        <div class="lrow" style={{ 'flex-wrap': 'wrap', 'row-gap': '12px', 'padding-bottom': '14px' }}>
          <span class="lrow-i" style={{ '--tint': 'var(--purple)' }}>
            <Icon name="palette" />
          </span>
          <span class="lrow-m">
            <span class="lrow-t">Accent color</span>
          </span>
          <span class="lrow-v">{accent()}</span>
          <AccentSwatches />
        </div>
        {/* The little pictures in the app (the streak flame, medals, and freezes):
            RepLedger's own icons by default, which follow the accent and the theme, or the system's
            emoji for those who like them (components/Glyph.solid.tsx). Synced like the theme. */}
        <Row icon="sparkles" iconTint="var(--orange)" title="Icons" subtitle="The flame, the medals and friends.">
          <Segmented
            class="seg-inline"
            options={[
              { value: 'opengym', label: 'RepLedger' },
              { value: 'emoji', label: 'Emoji' },
            ]}
            value={icons() === 'emoji' ? 'emoji' : 'opengym'}
            onChange={(v) =>
              update((s) => {
                if (v === 'emoji') s.icons = 'emoji'
                else delete s.icons
              })
            }
          />
        </Row>
        {/* Your own streak flame and freeze, over either choice above (components/StreakIconPicker.jsx). */}
        <Show when={motivation()}>
          <StreakIconRows />
        </Show>
        {/* How forgiving the streak is (components/StreakRule.jsx), from the moment it is saved. */}
        <Show when={motivation()}>
          <StreakRuleRows />
        </Show>
        {/* Sauna, ice bath, massage (lib/recovery-sessions.js): off, they leave the streak alone. */}
        <Show when={motivation()}>
          <Row
            icon="sparkles"
            iconTint="var(--teal)"
            title="Recovery counts for the streak"
            subtitle="A week with only a sauna or an ice bath keeps the streak going."
          >
            <Switch
              aria-label="Recovery counts for the streak"
              checked={recoveryStreak() === true}
              onChange={(v) =>
                update((s) => {
                  if (v) s.recoveryStreak = true
                  else delete s.recoveryStreak
                })
              }
            />
          </Row>
        </Show>
        {/* Runs, rides, matches (lib/activities.js): off, they leave the streak alone. */}
        <Show when={motivation()}>
          <Row
            icon="figureRun"
            iconTint="var(--blue)"
            title="Sport counts for the streak"
            subtitle="A week with only a run or a padel match keeps the streak going."
          >
            <Switch
              aria-label="Sport counts for the streak"
              checked={activityStreak() === true}
              onChange={(v) =>
                update((s) => {
                  if (v) s.activityStreak = true
                  else delete s.activityStreak
                })
              }
            />
          </Row>
        </Show>
        {/* Motion and text size (lib/display-prefs.ts): this device only, like the app icon. */}
        <DisplayRows />
        {/* How the muscle map is drawn. The exercise drawings follow it until they are set below. */}
        <Row icon="figureStrength" iconTint="var(--teal)" title="Body diagram">
          <Segmented
            class="seg-inline"
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
            ]}
            value={body() === 'female' ? 'female' : 'male'}
            onChange={(v) =>
              update((s) => {
                s.body = v
              })
            }
          />
        </Row>
        {/* Which figure the exercise animations show where both exist (about 940 exercises; the
            rest are drawn once). Only the picture changes: the exercise and its id stay the same,
            so nothing logged is touched, on this device or any other. */}
        <Row
          icon="figureStrength"
          iconTint="var(--teal)"
          title="Exercise drawings"
          subtitle="Where an exercise is drawn on both figures. Your workouts stay exactly as they are."
        >
          <Segmented
            class="seg-inline"
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
            ]}
            value={figure()}
            onChange={(v) =>
              update((s) => {
                s.exFigure = v
              })
            }
          />
        </Row>
      </Section>
      <Section title="On Home">
        {/* The Home summary is optional; hiding it leaves weight logging, history and Stats intact. */}
        <Show when={bodyOn()}>
          <Row icon="scale" iconTint="var(--green)" title="Body weight" subtitle="Show the body weight card on Home.">
            <Switch
              checked={showWeightCard() !== false}
              onChange={(v) =>
                update((s) => {
                  s.showWeightCard = v
                })
              }
            />
          </Row>
        </Show>
        {/* A small card when a muscle is still recovering or has been left out a while
            (lib/recovery-hint.js). One at a time, and it can be put away for the day. */}
        <Show when={healthOn()}>
          <Row
            icon="figureStrength"
            iconTint="var(--green)"
            title="Recovery tips"
            subtitle="A small hint on Home about what has rested and what is still recovering."
          >
            <Switch
              aria-label="Recovery tips"
              checked={recoveryHint() !== false}
              onChange={(v) =>
                update((s) => {
                  setRecoveryHint(s, v)
                })
              }
            />
          </Row>
        </Show>
        {/* Three goals a month on Home, sized to how you train (lib/challenges.js). Off: no card,
            no Stats progress; badges already earned stay on the shelf. */}
        {/* Monday's Your week and the 1st's Your month (lib/recap.js). On unless switched off. */}
        <Show when={motivation()}>
          <Row
            icon="chart"
            iconTint="var(--purple)"
            title="Week and month recap"
            subtitle="A small card when a new week or month starts: what the last one added up to."
          >
            <Switch
              aria-label="Week and month recap"
              checked={recap() !== false}
              onChange={(v) =>
                update((s) => {
                  s.recap = v
                })
              }
            />
          </Row>
        </Show>
        {/* This week's sets for the muscle with the most room, under the streak (components/WeeklySets.solid.tsx). */}
        <Row
          icon="figureStrength"
          iconTint="var(--teal)"
          title="Weekly sets on Home"
          subtitle="The muscle with the most room left this week, under your streak."
        >
          <Switch
            aria-label="Weekly sets on Home"
            checked={homeMuscleSets() === true}
            onChange={(v) =>
              update((s) => {
                s.homeMuscleSets = v
              })
            }
          />
        </Row>
        <Show when={motivation()}>
          <Row
            icon="target"
            iconTint="var(--orange)"
            title="Monthly challenges"
            subtitle="Three goals a month on Home, sized to how you train."
          >
            <Switch
              aria-label="Monthly challenges"
              checked={monthlyChallenges() !== false}
              onChange={(v) =>
                update((s) => {
                  s.monthlyChallenges = v
                })
              }
            />
          </Row>
        </Show>
        {/* The bar at the top that says the app is offline, kept local, or not synced (#369, #330).
            Here and not under Server & sync. Switching it on
            also brings back the no-server line its × hid (#454). */}
        <Show when={!DEMO}>
          <Row
            icon="cloud"
            iconTint="var(--blue)"
            title="Show connection status"
            subtitle="Off: the bar at the top is hidden. A dot on Home still warns when syncing is stuck."
          >
            <Switch
              checked={connStatus() !== false}
              onChange={(v) =>
                update((s) => {
                  s.connStatus = v
                  if (v) s.connLocal = true
                })
              }
            />
          </Row>
        </Show>
      </Section>
    </>
  )
}
