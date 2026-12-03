/** @jsxImportSource @solidjs/web */
// A side's own drop-set/rest-pause sub-rows (issue #60), in Solid (SideExtras.tsx is the React one):
// the intensifier is logged per limb, so the drops and bursts hang under that side's row, each
// editable, exactly like a straight set's do under its row. Reads the side object, not the aggregate.
import { For } from 'solid-js'
import type { SetRow, SetSide } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../../components/Icon.solid.tsx'
import { isClusterSet, dropsOf, clustersOf } from '../../lib/workout-model.ts'
import MiniStepper from './MiniStepper.solid.tsx'
import type { BlockCtx } from './block-ctx.ts'

export default function SideExtras(props: { ctx: BlockCtx; s: SetRow; i: number; side: Side }) {
  const sd = (): SetSide => (props.s.sides && props.s.sides[props.side]) || {}
  const say = (sub: string, label: string | null) => props.ctx.subSay(props.s, props.i, sub, label, props.side)
  const burst = (ci: number) => (isClusterSet(props.s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`)
  return (
    <>
      <For each={dropsOf(sd())} keyed={false}>
        {(d, di) => (
          <div class={'subrow' + (sd().done ? ' done' : '')}>
            <span class="subn">{`Drop ${di + 1}`}</span>
            <MiniStepper
              value={d().w}
              step={props.ctx.loadStep}
              dec
              onChange={(v) => props.ctx.setDropField(props.i, di, 'w', v, props.side)}
              snapWeightStep
              say={(x) => say(`Drop ${di + 1}`, nameIn(props.ctx.col1.hd, x))}
              stepLoad={props.ctx.stepLoad}
            />
            <MiniStepper
              value={d().r}
              step={1}
              dec={false}
              onChange={(v) => props.ctx.setDropField(props.i, di, 'r', v, props.side)}
              say={(x) => say(`Drop ${di + 1}`, nameIn(props.ctx.col2?.hd, x))}
              stepLoad={props.ctx.stepLoad}
            />
            <button
              class="iconbtn"
              aria-label={say(`Drop ${di + 1}`, 'Remove')}
              onClick={() => props.ctx.removeDrop(props.i, di)}
            >
              <Icon name="xmark" />
            </button>
          </div>
        )}
      </For>
      <For each={clustersOf(sd())} keyed={false}>
        {(c, ci) => (
          <div class={'subrow' + (sd().done ? ' done' : '')}>
            <span class="subn">{burst(ci)}</span>
            <MiniStepper
              value={c().r}
              step={1}
              dec={false}
              onChange={(v) => props.ctx.setClusterField(props.i, ci, v, props.side)}
              say={(x) => say(burst(ci), nameIn(props.ctx.col2?.hd, x))}
              stepLoad={props.ctx.stepLoad}
            />
            <span class="dim small">{c().restSec}s</span>
            <button
              class="iconbtn"
              aria-label={say(burst(ci), 'Remove')}
              onClick={() => props.ctx.removeCluster(props.i, ci)}
            >
              <Icon name="xmark" />
            </button>
          </div>
        )}
      </For>
    </>
  )
}
