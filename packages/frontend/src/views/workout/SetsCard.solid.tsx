/** @jsxImportSource @solidjs/web */
// The sets of one exercise block, in Solid (SetsCard.tsx is the React one): the column heads, every
// set, and Add set. Rows are keyed by index, as React's are, so typing in a row keeps its field.
import { For, Show } from 'solid-js'
import { setSpanAt } from '../../lib/history.ts'
import { withCardioBy } from '../../lib/distance.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Workout.styles.ts'
import SetItem from './SetItem.solid.tsx'
import type { BlockCtx } from './block-ctx.ts'

export default function SetsCard(props: { ctx: BlockCtx }) {
  const c = () => props.ctx
  const addClass = 'wk-add ' + sx(null, styles.wkAdd).class
  const name = (label: string) => (c().several ? c().inEx(label) : undefined)
  const swapName = () => (c().byDist ? 'Log speed instead' : 'Log distance instead')
  const switchCardioBy = () => {
    const { entry, byDist } = c()
    c().update((st) => {
      st.cardioBy = withCardioBy(st.cardioBy, entry.id, byDist ? 'speed' : 'distance')
    })
  }
  const col3 = () => c().col3
  const addSet = () => (
    <Button class={addClass} size="sm" icon="plus" aria-label={name('Add set')} onClick={() => c().onAddSet()}>
      Add set
    </Button>
  )
  return (
    <div class="card" style={{ 'margin-top': '12px', 'margin-bottom': '0' }}>
      {/* the header carries the same eff3/timed sizing as the rows, or the labels drift off their
          columns; over L/R rows it also has to skip the side badge in front of the weight cell */}
      <div
        class={
          'sethead' +
          (c().col3 ? ' eff3' : '') +
          (c().timed ? ' timed' : '') +
          (c().perSide ? ' per-side' : '') +
          (c().wc.steppers ? '' : ' plain')
        }
      >
        <span class="n-sp" />
        <span class="w-sp">{c().col1.hd}</span>
        <Show when={c().col2}>
          {(col2) => (
            <span class={col2().dec ? 'r-sp dec' : 'r-sp'}>
              <Show when={c().cardio && !c().editing} fallback={col2().hd}>
                <button
                  type="button"
                  class="hd-swap"
                  onClick={switchCardioBy}
                  aria-label={swapName()}
                  title={swapName()}
                >
                  {col2().hd}
                  <Icon name="swap" />
                </button>
              </Show>
            </span>
          )}
        </Show>
        <Show when={col3()}>
          {(col3) => <span class={'eff' in col3() ? 'eff-sp' : 'r-sp inc-sp'}>{col3().hd}</span>}
        </Show>
        <Show when={c().timed}>
          <span class="ck-sp" />
        </Show>
        <span class="ck-sp" />
      </div>
      <span id={c().optsId} class="vh">
        Options: copy, remove
      </span>
      <For each={c().entry.sets} keyed={false}>
        {(s, i) => <SetItem ctx={c()} s={s()} i={i} />}
      </For>
      <div style={{ height: '8px' }} />
      <Show when={c().wc.setShortcuts} fallback={addSet()}>
        <div class="row" style={{ 'flex-wrap': 'wrap' }}>
          <Button
            class={addClass}
            size="sm"
            icon="sunrise"
            aria-label={name('Add warm-up set')}
            onClick={() => c().onAddWarmup()}
          >
            Add warm-up set
          </Button>
          <Button
            class={addClass}
            size="sm"
            icon="minus"
            aria-label={name('Remove set')}
            disabled={c().entry.sets.length <= setSpanAt(c().entry.sets, c().entry.sets.length - 1)[1]}
            onClick={() => c().onRemoveSet()}
          >
            Remove set
          </Button>
          {addSet()}
        </div>
      </Show>
    </div>
  )
}
