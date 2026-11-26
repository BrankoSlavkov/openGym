/** @jsxImportSource @solidjs/web */
// One exercise of the muscle explorer's results (Solid, migration-plan.md C2). The name is the row's
// button, stretched over it; Plan is its sibling (card dismiss pass), or the pick icon in a picker.
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { bestWeightFor } from '../../lib/history.ts'
import { exerciseNameText, fmtNum } from '../../lib/format.ts'
import { MUSCLE_NAME, musclesOf } from '../../lib/muscles.ts'
import { exerciseNameClass, exerciseNameFor } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { isFav } from '../../lib/favourites.ts'
import type { Exercise } from '../../lib/domain-types.ts'
import Thumb from '../Thumb.solid.tsx'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'

export default function ExplorerRow(props: {
  ex: Exercise
  /** The muscles lit on the map: a row that works one of them first says "Primary target". */
  lit: string[]
  onChoose: (ex: Exercise) => void
  onPlan?: (ex: Exercise) => void
  picking: boolean
  pickIcon: string
}) {
  const st = useStore.select((s) => s.S)
  const best = createMemo(() => bestWeightFor(st(), props.ex.id))
  // The name you gave it (S.exShownName, registered by the store before it changes).
  const renamed = useStore.select((s) => s.S.exShownName)
  const name = createMemo(() => {
    renamed()
    return { text: exerciseNameFor(props.ex), cls: exerciseNameClass(props.ex) }
  })
  const primary = createMemo(() => {
    const w = musclesOf(props.ex)
    return props.lit.some((m) => w[m] === 1)
  })
  return (
    <div class="item tap-host">
      <Thumb ex={props.ex} />
      <button type="button" class="grow item-open tap-main" onClick={() => props.onChoose(props.ex)}>
        <span class={`tt ${name().cls}`}>
          <Show when={isFav(st(), props.ex.id)}>
            <Icon name="starFill" class="fav-star" />
          </Show>
          {name().text}
        </span>
        <span class="ss">
          {primary() ? 'Primary target' : 'Also trains'} ·{' '}
          <span class="capitalize">
            {(props.ex.tg && MUSCLE_NAME[props.ex.tg]) || props.ex.tg || props.ex.bp} · {props.ex.eq}
          </span>
        </span>
      </button>
      <Show when={!props.picking} fallback={<Icon name={props.pickIcon} class="chev" />}>
        <Show when={best() > 0}>
          <span class="tag acc">{fmtNum(best())}</span>
        </Show>
        <Button
          size="sm"
          variant="tinted"
          icon="plus"
          aria-label={nameIn(exerciseNameText(props.ex), 'Plan')}
          onClick={() => props.onPlan?.(props.ex)}
        >
          Plan
        </Button>
      </Show>
    </div>
  )
}
