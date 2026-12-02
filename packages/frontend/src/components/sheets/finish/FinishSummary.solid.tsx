/** @jsxImportSource @solidjs/web */
// The summary after Finish: the numbers, the records, the way out right under them, then the body
// map, what is next, the routine offer and the photo corner. Locked: only its buttons leave it.
// migration-plan.md, B5; was FinishSummary.tsx. The media corner is a React island.
import { createMemo, For, Show, untrack } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { EXIDX } from '../../../lib/exercises.ts'
import { fmtNum, fmtVol, fmtDur, setsWorkCount } from '../../../lib/format.ts'
import { sessionVolume, setsDone, workSetsDone } from '../../../lib/history.ts'
import { exerciseNameFor, exerciseNameClass } from '../../../lib/exercise-name.ts'
import { closeThenNav } from '../../../lib/nav.ts'
import { loadOfWorkouts } from '../../../lib/muscles.ts'
import type { sessionPrs } from '../../../lib/finish-workout.ts'
import { isOn } from '../../../lib/modules.ts'
import type { Workout } from '../../../lib/domain-types.ts'
import { openSolidSheet } from '../../../shell/solid-sheet.ts'
import { ReactIsland } from '../../../solid/ReactIsland.solid.tsx'
import * as stylex from '@stylexjs/stylex'
import { componentStyles } from '../../../sheets.styles.ts'
import CircuitResults from '../../CircuitResults.solid.tsx'
import Icon from '../../Icon.solid.tsx'
import { Button } from '../../ui.solid.ts'
import BodyMap from '../../BodyMap.solid.tsx'
import { WorkoutMediaSection } from '../shared/react-sheet-parts.ts'
import { shareWorkoutSheet } from '../solid-sheets-lazy.ts'
import { S } from '../shared/store.ts'
import KeepInRoutine, { type RoutineAddition } from './KeepInRoutine.solid.tsx'
import { CardioDone, LastAndNext } from './LastAndNext.solid.tsx'

export interface FinishSummaryOptions {
  w: Workout
  prs: string[]
  e1prs?: ReturnType<typeof sessionPrs>['e1prs']
  additions?: RoutineAddition[]
}

const nameSpan = (id: string) => {
  const ex = EXIDX[id]
  return <span class={exerciseNameClass(ex)}>{ex ? exerciseNameFor(ex) : id}</span>
}
const recordIcon = { 'font-size': 'var(--fs-footnote)', 'margin-top': '2px', flex: 'none' }

function FinishSummary(props: FinishSummaryOptions & { close: () => void }) {
  const st = useStore.select((s) => s.S)
  // The map redraws only when what it shows changes: the body choice (the workout is fixed).
  const body = useStore.select((s) => s.S.body)
  const load = loadOfWorkouts([untrack(() => props.w)])
  const volume = createMemo(() => fmtVol(sessionVolume(props.w, st()), st().unit))
  const e1prs = () => props.e1prs ?? []
  const leave = () => closeThenNav(props.close, '/home')
  return (
    <div style={{ 'text-align': 'center', padding: '8px 0' }}>
      {/* Sticky, so the summary can be left from the top however far it has been scrolled. */}
      <div class={'fin-x ' + stylex.props(componentStyles.finX).className}>
        <button type="button" class="iconbtn" aria-label="Close" onClick={leave}>
          <Icon name="xmark" />
        </button>
      </div>
      <div
        style={{
          'font-size': '2.75rem',
          display: 'flex',
          'justify-content': 'center',
          color: 'var(--acc-ink)',
          position: 'relative',
        }}
      >
        <Icon name="trophy" />
      </div>
      <h3 style={{ margin: '8px 0' }}>Workout complete!</h3>
      <div class="tiles fin" style={{ 'text-align': 'start' }}>
        <div class="tile">
          <div class="l">Duration</div>
          <div class="v v-sm">{fmtDur(Number(props.w.end) - Number(props.w.start))}</div>
        </div>
        <div class="tile">
          <div class="l">Volume</div>
          <div class="v v-sm">{volume()}</div>
        </div>
        <div class="tile wide">
          <div class="l">Sets</div>
          <div class="v v-sm">{setsWorkCount(setsDone(props.w), workSetsDone(props.w))}</div>
        </div>
        <div class="tile narrow">
          <div class="l">PRs</div>
          <div class="v v-sm">{props.prs.length || '–'}</div>
        </div>
      </div>
      <Show when={props.prs.length > 0 || e1prs().length > 0}>
        <div style={{ 'text-align': 'start', 'margin-bottom': '12px' }}>
          <For each={props.prs}>
            {(id) => (
              <div class="small accent row" style={{ gap: '6px', 'align-items': 'flex-start' }}>
                <Icon name="trophy" style={recordIcon} />
                <span>New PR: {nameSpan(id)}</span>
              </div>
            )}
          </For>
          <For each={e1prs()}>
            {(p) => (
              <div class="small accent row" style={{ gap: '6px', 'align-items': 'flex-start' }}>
                <Icon name="chartLine" style={recordIcon} />
                <span>
                  Best estimated 1RM: {nameSpan(p.id)} · {fmtNum(p.est)} {st().unit}
                </span>
              </div>
            )}
          </For>
        </div>
      </Show>
      <CircuitResults w={props.w} />
      {/* Done is one tap away right under the numbers: the body map, what's next and the photo
        corner sit below it for whoever wants them, nobody has to scroll to leave (Discord). */}
      <div class={'fin-actions ' + stylex.props(componentStyles.finActions).className}>
        <Button variant="primary" onClick={leave}>
          Nice!
        </Button>
        {/* The workout as a picture for a Story or a chat (components/ShareWorkout.solid.tsx), the same
          card History's Share as image makes. */}
        <Show when={isOn(st(), 'motivation')}>
          <Button
            variant="tinted"
            icon="share"
            data-fin-share
            onClick={() => shareWorkoutSheet(S().workouts.find((x) => x.id === props.w.id) || props.w)}
          >
            Share
          </Button>
        </Show>
      </div>
      <div style={{ height: '14px' }} />
      <h4 class="sec" style={{ 'text-align': 'start' }}>
        What you just trained
      </h4>
      <BodyMap load={load} body={body()} />
      <div style={{ height: '14px' }} />
      <LastAndNext st={st()} w={props.w} />
      <CardioDone st={st()} w={props.w} />
      <KeepInRoutine additions={props.additions} />
      {/* The moment for a progress photo or the clip of a set: the workout is already saved, so
        what is added here goes straight onto its record. */}
      <div style={{ 'text-align': 'start' }}>
        <ReactIsland component={WorkoutMediaSection} props={{ w: props.w, hint: true }} />
      </div>
    </div>
  )
}

export const finishSummarySheet = (opts: FinishSummaryOptions) =>
  openSolidSheet((close) => <FinishSummary {...opts} close={close} />, { kind: 'center', locked: true, wide: true })
