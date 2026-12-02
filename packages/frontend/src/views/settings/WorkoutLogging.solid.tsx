/** @jsxImportSource @solidjs/web */
import { isOn } from '../../lib/modules.ts'
import { Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { effortOf } from '../../lib/history.ts'
import { newExLine } from '../../components/new-ex-defaults-line.ts'
import { newExDefaultsSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Section, Row, SelectRow, Switch, Segmented } from '../../components/ui.solid.ts'
import { effortHelpSheet } from './EffortHelpSheet.solid.tsx'

// Settings → Workout → Logging: what each set shows and records, and how the session is laid out.
export default function WorkoutLogging() {
  const autoNextExercise = useStore.select((s) => s.S.autoNextExercise)
  const collapseCompleted = useStore.select((s) => s.S.collapseCompleted)
  const liveRecords = useStore.select((s) => s.S.liveRecords)
  const logRef = useStore.select((s) => s.S.logRef)
  const recordHints = useStore.select((s) => s.S.recordHints)
  const recordSound = useStore.select((s) => s.S.recordSound)
  const setTrend = useStore.select((s) => s.S.setTrend)
  const skipCompleted = useStore.select((s) => s.S.skipCompleted)
  const effort = useStore.select(({ S }) => effortOf(S))
  const defaults = useStore.select(({ S }) => newExLine(S))
  const modules = useStore.select((s) => s.S.modules)
  const layout = useStore.select(({ S }) =>
    S.workoutView === 'list' || S.workoutView === 'compact' || S.workoutView === 'focus' ? S.workoutView : 'cards',
  )
  const update = useStore.getState().update

  return (
    <Section title="Logging">
      {/* Two names for the same judgement, so the column asks in the scale you already think in.
            The (i) sits before the control: you read it on the way to the choice, not after it. */}
      <Show when={isOn({ modules: modules() }, 'effort')}>
        <Row icon="gauge" iconTint="var(--purple)" title="Effort per set">
          <button class="helpbtn" aria-label="What are RIR and RPE?" onClick={effortHelpSheet}>
            <Icon name="info" />
          </button>
          <Segmented
            class="seg-inline"
            options={[
              { value: 'none', label: 'Off' },
              { value: 'rir', label: 'RIR' },
              { value: 'rpe', label: 'RPE' },
            ]}
            value={effort()}
            onChange={(v) =>
              update((s) => {
                s.effort = v
                delete s.showRir
              })
            }
          />
        </Row>
      </Show>
      {/* The line under each exercise that the rows are held against (#173). Tapping the line in
            a workout switches it too; this is where the choice can be found without knowing that. */}
      <SelectRow
        icon="history"
        iconTint="var(--blue)"
        title="Shown under each exercise"
        value={logRef() === 'best' ? 'best' : 'last'}
        onChange={(v) =>
          update((s) => {
            s.logRef = v
          })
        }
        options={[
          { value: 'last', label: 'Last time', subtitle: 'What you did the last time, in that routine.' },
          {
            value: 'best',
            label: 'Best set',
            subtitle: 'Your heaviest set of the exercise, from any workout.',
          },
        ]}
      />
      {/* Each finished set against the same set last time (#907, lib/set-trend.js), in the
            workout and in History. On unless switched off. */}
      <Row
        icon="arrowUp"
        iconTint="var(--green)"
        title="Compare sets with last time"
        subtitle="A small ↑, = or ↓ on each set you finish, in the workout and in History."
      >
        <Switch
          aria-label="Compare sets with last time"
          checked={setTrend() !== false}
          onChange={(v) =>
            update((s) => {
              s.setTrend = v
            })
          }
        />
      </Row>
      {/* Records on the set (lib/set-records.js): the trophy the moment a set beats a record, the
            same mark in History, and the quiet line before a set. All on unless switched off. */}
      <Row
        icon="trophy"
        iconTint="var(--yellow)"
        title="Record trophies"
        subtitle="A trophy and a buzz the moment a set beats a record, and the same mark in History."
      >
        <Switch
          aria-label="Record trophies"
          checked={liveRecords() !== false}
          onChange={(v) =>
            update((s) => {
              s.liveRecords = v
            })
          }
        />
      </Row>
      <Show when={liveRecords() !== false}>
        <Row
          icon="bell"
          iconTint="var(--orange)"
          title="Cheer on a record"
          subtitle="Two happy notes after the tick, when sounds are on."
        >
          <Switch
            aria-label="Cheer on a record"
            checked={recordSound() !== false}
            onChange={(v) =>
              update((s) => {
                s.recordSound = v
              })
            }
          />
        </Row>
      </Show>
      <Row
        icon="target"
        iconTint="var(--blue)"
        title="How close to a record"
        subtitle="Under the next set: its share of your best e1RM and the reps a record needs."
      >
        <Switch
          aria-label="How close to a record"
          checked={recordHints() !== false}
          onChange={(v) =>
            update((s) => {
              s.recordHints = v
            })
          }
        />
      </Row>
      {/* QOL Q10: 2 × 8 instead of 3 × 10 for everything you add (lib/history.js newExDefaultsOf). */}
      <Row
        icon="plus"
        iconTint="var(--green)"
        title="New exercises start with"
        value={defaults()}
        accessory="chevron"
        onClick={newExDefaultsSheet}
      />
      {/* One exercise at a time (cards with Prev/Next), the whole session stacked as a
            scrollable list, or that list stripped to just names and set rows (compact). Legacy or
            unknown values read as cards. The workout's ⋯ menu can override it for one session. */}
      <Row icon="layout" iconTint="var(--blue)" title="Layout">
        <Segmented
          class="seg-inline"
          options={[
            { value: 'cards', label: 'Cards' },
            { value: 'list', label: 'List' },
            { value: 'compact', label: 'Compact' },
            { value: 'focus', label: 'Focus' },
          ]}
          value={layout()}
          onChange={(v) =>
            update((s) => {
              s.workoutView = v
            })
          }
        />
      </Row>
      {/* The saved side of the Layout menu's "Collapse completed exercises" (#241): on here, every
            session starts with it, and the menu still flips it for one session. Setting it here
            also drops a running session's own choice, so the switch does what it says right away. */}
      <Row
        icon="minimize"
        iconTint="var(--teal)"
        title="Collapse completed exercises"
        subtitle="In List and Compact, a finished exercise folds into one line."
      >
        <Switch
          aria-label="Collapse completed exercises"
          checked={!!collapseCompleted()}
          onChange={(v) =>
            update((s) => {
              s.collapseCompleted = v
              if (s.active) delete s.active.collapseCompleted
            })
          }
        />
      </Row>
      {/* Its counterpart for Cards and Focus (#523): Prev, Next and the swipe jump over an
            exercise whose every set is done. */}
      <Row
        icon="skipForward"
        iconTint="var(--teal)"
        title="Skip completed exercises"
        subtitle="In Cards and Focus, Prev and Next hop over a finished exercise."
      >
        <Switch
          aria-label="Skip completed exercises"
          checked={skipCompleted() === true}
          onChange={(v) =>
            update((s) => {
              if (v) s.skipCompleted = true
              else delete s.skipCompleted
            })
          }
        />
      </Row>
      {/* #1017: what a timed exercise already does (#532), for every exercise: once the rest
            after its last set runs out, the next exercise comes up without a tap. */}
      <Row
        icon="chevronRight"
        iconTint="var(--teal)"
        title="Next exercise when the rest ends"
        subtitle="In Cards and Focus, the next exercise comes up by itself once the rest after the last set runs out. Hands stay on the chalk."
      >
        <Switch
          aria-label="Next exercise when the rest ends"
          checked={autoNextExercise() === true}
          onChange={(v) =>
            update((s) => {
              if (v) s.autoNextExercise = true
              else delete s.autoNextExercise
            })
          }
        />
      </Row>
    </Section>
  )
}
