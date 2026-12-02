/** @jsxImportSource @solidjs/web */
import { createMemo } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { workoutControls, type WorkoutControls } from '../../lib/workout-controls.ts'
import { POLICIES_FOR, POLICY_NAME, POLICY_DESC, profileRule } from '../../lib/progression.ts'
import { DeloadRows } from '../../components/DeloadRows.solid.tsx'
import { Section, Row, SelectRow, Switch } from '../../components/ui.solid.ts'

// Settings → Workout → Fine-tuning.
export default function AdvancedPage() {
  const autoHolds = useStore.select((s) => s.S.autoHolds)
  const lastFrom = useStore.select((s) => s.S.lastFrom)
  const startFrom = useStore.select((s) => s.S.startFrom)
  const timedSetOvertime = useStore.select((s) => s.S.timedSetOvertime)
  const progression = useStore.select(({ S }) => profileRule(S))
  const update = useStore.getState().update

  // S.wc overlays DEF.wc, so a profile from before these switches existed reads as the lean default.
  const controls = useStore.select(({ S }) => S.wc)
  const wc = createMemo(() => workoutControls({ wc: controls() }))
  const setWc = (k: keyof WorkoutControls, v: boolean) =>
    update((s) => {
      s.wc = { ...workoutControls(s), [k]: v }
    })
  return (
    <>
      <Section title="Sessions and timed sets">
        {/* The rule of every reps exercise whose routine sets none (lib/progression.js
              profileRule). Absent reads as linear, the way the app always behaved. A routine's or
              an exercise's own rule still wins. */}
        <SelectRow
          icon="chartLine"
          iconTint="var(--blue)"
          title="Default progression"
          value={progression()}
          onChange={(v) =>
            update((s) => {
              s.progDefault = v
            })
          }
          options={POLICIES_FOR.reps.map((p) => ({
            value: p,
            label: POLICY_NAME[p],
            subtitle: POLICY_DESC[p],
          }))}
        />
        {/* A deload week every N weeks without a programme, and the suggestion (lib/deload-cycle.js). */}
        <DeloadRows />
        {/* Whose reps a planned session opens with (lib/session-start.js). The plan's by default:
              the routine is what you said you would do, and history and progression decide the
              weight. The other choice is the old behaviour, reps carried over from last time, and
              the weight too for an exercise with progression off. Absent (an older profile) reads
              as the plan. */}
        <SelectRow
          icon="clipboard"
          iconTint="var(--green)"
          title="Planned sessions start from"
          value={startFrom() === 'last' ? 'last' : 'plan'}
          onChange={(v) =>
            update((s) => {
              s.startFrom = v
            })
          }
          options={[
            {
              value: 'plan',
              label: 'Your plan',
              subtitle: 'The routine’s sets and reps. Your history decides the weight.',
            },
            {
              value: 'last',
              label: 'Your last session',
              subtitle:
                'The reps you logged last time in that routine, carried over, and any warm-ups you set up yourself. With progression off, the weight too.',
            },
          ]}
        />
        {/* Where "last time" is read from (lib/history.js lastAcrossRoutines, #770): the routine's
              own last session by default (#216), so a heavy and a light day keep their numbers.
              'any' reads the exercise's newest session wherever it was. Absent reads as the routine. */}
        <SelectRow
          icon="history"
          iconTint="var(--indigo)"
          title="Last time means"
          value={lastFrom() === 'any' ? 'any' : 'routine'}
          onChange={(v) =>
            update((s) => {
              s.lastFrom = v
            })
          }
          options={[
            {
              value: 'routine',
              label: 'This routine',
              subtitle: 'Your last session of the exercise in the same routine. Heavy day and light day stay apart.',
            },
            {
              value: 'any',
              label: 'Any workout',
              subtitle: 'The last time you did the exercise, whichever routine it was in.',
            },
          ]}
        />
        <Row
          icon="stopwatch"
          iconTint="var(--orange)"
          title="Keep timing after target"
          subtitle="Timed sets continue up to 15 extra minutes. Tap Done to log the actual duration."
        >
          <Switch
            aria-label="Keep timing after target"
            checked={!!timedSetOvertime()}
            onChange={(v) =>
              update((s) => {
                s.timedSetOvertime = v
              })
            }
          />
        </Row>
        {/* Timed holds that run themselves (lib/auto-holds.js): rest over, 3-2-1, the hold, its
              rest, and round again. Off by default; an exercise can say otherwise in its settings. */}
        <Row
          icon="timer"
          iconTint="var(--teal)"
          title="Timed holds start by themselves"
          subtitle="When the rest ends: 3, 2, 1 and the hold starts. Pause, restart or stop it any time."
        >
          <Switch
            aria-label="Timed holds start by themselves"
            checked={autoHolds() === true}
            onChange={(v) =>
              update((s) => {
                s.autoHolds = v
              })
            }
          />
        </Row>
      </Section>
      {/* The lean workout screen keeps the sets and one "more" button per exercise; each switch
            brings one of the old always-visible button groups back for people who liked them. */}
      <Section
        title="Buttons on the workout screen"
        footer="Everything hidden here stays one tap away: the ⋯ button of an exercise and the number of a set."
      >
        <Row
          icon="plusCircle"
          iconTint="var(--green)"
          title="Weight and reps buttons"
          subtitle="Off: tap the number and type it"
        >
          <Switch checked={wc().steppers} onChange={(v) => setWc('steppers', v)} />
        </Row>
        <Row icon="bolt" iconTint="var(--orange)" title="Drop and burst shortcuts on every set">
          <Switch checked={wc().setShortcuts} onChange={(v) => setWc('setShortcuts', v)} />
        </Row>
        {/* Swipe actions (v1.3.11): not a button, but the same question of what a set row does. The
              one switch covers Plan's lists too; the stored key keeps its old name, swipeSets. */}
        <Row
          icon="swap"
          iconTint="var(--indigo)"
          title="Swipe actions"
          subtitle="Sets, routines and the loop: left removes, right copies"
        >
          <Switch aria-label="Swipe actions" checked={wc().swipeSets} onChange={(v) => setWc('swipeSets', v)} />
        </Row>
        {/* The chip row at the top of a workout (#323): not a button row, but the same question of
              what the workout screen shows. On by default, it is about one line tall. */}
        <Row
          icon="more"
          iconTint="var(--mint)"
          title="Exercise chips at the top"
          subtitle="A numbered dot per exercise, filled as you go. Tap one to jump there."
        >
          <Switch
            aria-label="Exercise chips at the top"
            checked={wc().exerciseChips}
            onChange={(v) => setWc('exerciseChips', v)}
          />
        </Row>
        {/* The live session's body (#670): at the end of the chip row, or in the header without it. */}
        <Row
          icon="figureStrength"
          iconTint="var(--orange)"
          title="Muscle map at the top"
          subtitle="A tiny body that lights up as you tick sets. Tap it for the details."
        >
          <Switch aria-label="Muscle map at the top" checked={wc().muscleMap} onChange={(v) => setWc('muscleMap', v)} />
        </Row>
        <Row icon="link" iconTint="var(--blue)" title="Superset buttons in the exercise header">
          <Switch checked={wc().pairButtons} onChange={(v) => setWc('pairButtons', v)} />
        </Row>
        <Row icon="swap" iconTint="var(--teal)" title="Move, swap and remove buttons below the exercise">
          <Switch checked={wc().exerciseButtons} onChange={(v) => setWc('exerciseButtons', v)} />
        </Row>
      </Section>
    </>
  )
}
