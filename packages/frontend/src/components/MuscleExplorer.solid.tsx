/** @jsxImportSource @solidjs/web */
// One explorer for the Library and every catalogue picker, in Solid (migration-plan.md, C2; the React
// one, MuscleExplorer.tsx, stays for the exercise picker until B6, the rules both follow are
// muscle-explorer-model.ts). Supplying `onPick` turns a result into a selection; without it the
// explorer behaves like the normal Library. The body map is still React (D5), drawn in an island.
import { Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import type { Exercise } from '../lib/domain-types.ts'
import type { TermMode } from '../lib/muscle-filter.ts'
import { sx } from '../solid/sx.ts'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import { styles } from './MuscleExplorer.styles.ts'
import { Segmented } from './ui.solid.ts'
import Button from './Button.solid.tsx'
import Icon from './Icon.solid.tsx'
import EquipShowing from './exercise-list/EquipShowing.solid.tsx'
import { BodyMap } from './muscle-explorer/react-explorer-parts.ts'
import { createExplorer } from './muscle-explorer/create-explorer.solid.ts'
import MuscleChips from './muscle-explorer/MuscleChips.solid.tsx'
import ExplorerResults from './muscle-explorer/ExplorerResults.solid.tsx'

const MATCH_OPTIONS: { value: TermMode; label: string }[] = [
  { value: 'all', label: 'All of them' },
  { value: 'any', label: 'Any of them' },
]

export default function MuscleExplorer(props: {
  onPick?: (exercise: Exercise) => void
  onDetail?: (exercise: Exercise) => void
  onPlan?: (exercise: Exercise) => void
  onBuild?: (terms: string[]) => void
  pickIcon?: string
  initial?: string | null
}) {
  const x = createExplorer(() => props.initial)
  const body = useStore.select((s) => s.S.body)
  const selected = () => x.terms().length > 0
  const choose = (ex: Exercise) => (props.onPick ?? props.onDetail)?.(ex)
  return (
    <>
      <Show when={x.profile()}>
        {(p) => <EquipShowing name={p().name} showAll={x.showAll()} onToggle={() => x.toggleShowAll()} />}
      </Show>
      <div class="card">
        <ReactIsland
          component={BodyMap}
          props={{ className: 'tappable', body: body(), selected: x.lit(), onMuscle: x.pick }}
        />
        <MuscleChips
          terms={x.terms()}
          openGroup={x.openGroup()}
          counts={x.counts()}
          onGroup={x.pickGroup}
          onMuscle={x.pick}
        />
        <Show when={x.terms().length > 1}>
          <div style={{ 'margin-top': '10px' }}>
            <Segmented value={x.match()} onChange={(v) => x.setMatch(v)} options={MATCH_OPTIONS} />
          </div>
        </Show>
        {/* Tap muscles, get a session (components/SessionBuilder.tsx), on the Library's explorer only. */}
        <Show when={props.onBuild && selected()}>
          <Button
            variant="primary"
            icon="sparkles"
            {...sx('mx-build', styles.mxBuild)}
            onClick={() => props.onBuild?.(x.terms())}
            data-build-session
          >
            Build a session
          </Button>
        </Show>
      </div>
      <Show when={!selected() && props.onPick}>
        <div class="empty">
          <div class="ico">
            <Icon name="figureStrength" />
          </div>
          Choose a muscle to see exercises that train it.
        </div>
      </Show>
      <Show when={selected()}>
        <ExplorerResults
          x={x}
          onChoose={choose}
          onPlan={props.onPlan}
          picking={!!props.onPick}
          pickIcon={props.pickIcon ?? 'plus'}
        />
      </Show>
    </>
  )
}
