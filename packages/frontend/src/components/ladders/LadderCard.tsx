/** @jsxImportSource @solidjs/web */
// One skill ladder in Exercises → Ladders, in Solid (migration-plan.md, E1; was LadderCard in
// Ladders.tsx): its rungs with the ones you reached, Train it, and Edit for your own.
import { createMemo, For, Show } from 'solid-js'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { exOr } from '../../lib/exercises.ts'
import { reachedRung, type LadderDef } from '../../lib/ladders.ts'
import type { AppState } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Ladders.styles.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { exerciseDetailSheet } from '../sheets/solid-sheets-lazy.ts'
import { ladderName, ladderProgress, rungState } from './ladders-core.ts'
import TrainIt from './TrainIt.solid.tsx'

export default function LadderCard(props: {
  workouts: AppState['workouts']
  ladder: LadderDef
  onEdit: (ladder: LadderDef) => void
}) {
  const top = createMemo(() => reachedRung({ workouts: props.workouts }, props.ladder))
  const progress = createMemo(() => ladderProgress(top(), props.ladder.steps.length))
  const name = createMemo(() => ladderName(props.ladder))
  return (
    <div class="card ladder-card" data-ladder={props.ladder.id}>
      <div class="row between" style={{ 'align-items': 'baseline', gap: '8px' }}>
        <h3 style={{ margin: 0 }}>{name()}</h3>
        <span class="small muted">{progress().text}</span>
      </div>
      <ol {...sx('ladder-steps', styles.ladderSteps)} aria-label={name()}>
        <For each={props.ladder.steps}>
          {(id, i) => {
            const ex = exOr(id)
            const state = () => rungState(i(), top(), progress().next)
            return (
              <li class={'ladder-step is-' + state()}>
                <button type="button" onClick={() => exerciseDetailSheet(ex)}>
                  <span class="ladder-dot" aria-hidden="true">
                    <Show when={state() === 'done'}>
                      <Icon name="check" />
                    </Show>
                  </span>
                  <span class={'ladder-n ' + exerciseNameClass(ex)}>{exerciseNameFor(ex)}</span>
                  <Show when={state() === 'next'}>
                    <span {...sx('ladder-tag', styles.ladderTag)}>{top() < 0 ? 'Start here' : 'Next up'}</span>
                  </Show>
                </button>
              </li>
            )
          }}
        </For>
      </ol>
      <div class="row" style={{ gap: '8px', 'margin-top': '12px', 'flex-wrap': 'wrap' }}>
        <Button
          size="sm"
          variant="tinted"
          icon="plus"
          aria-label={nameIn(name(), 'Train it')}
          onClick={() =>
            openSolidSheet((close) => <TrainIt ladder={props.ladder} rung={progress().next} close={close} />)
          }
        >
          Train it
        </Button>
        <Show when={props.ladder.own}>
          <Button
            size="sm"
            variant="ghost"
            aria-label={nameIn(name(), 'Edit')}
            onClick={() => props.onEdit(props.ladder)}
          >
            Edit
          </Button>
        </Show>
      </div>
    </div>
  )
}
