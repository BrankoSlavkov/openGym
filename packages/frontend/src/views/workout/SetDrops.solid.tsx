/** @jsxImportSource @solidjs/web */
// The drops, bursts and mini-sets under a straight set row, and the chips that add them, in Solid
// (SetDrops.tsx is the React one).
import { For, Show } from 'solid-js'
import type { SetRow } from '../../lib/domain-types.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../../components/Icon.solid.tsx'
import { isDropSet, isRestPauseSet, isClusterSet, dropsOf, clustersOf } from '../../lib/workout-model.ts'
import { sx } from '../../solid/sx.ts'
import { componentStyles } from '../Workout.styles.ts'
import PlateLine from './PlateLine.solid.tsx'
import MiniStepper from './MiniStepper.solid.tsx'
import type { BlockCtx } from './block-ctx.ts'

export default function SetDrops(props: { ctx: BlockCtx; s: SetRow; i: number }) {
  const say = (sub: string, label: string | null) => props.ctx.subSay(props.s, props.i, sub, label)
  const burst = (ci: number) => (isClusterSet(props.s) ? `Mini-set ${ci + 1}` : `Burst ${ci + 1}`)
  return (
    <>
      <For each={dropsOf(props.s)} keyed={false}>
        {(d, di) => (
          <>
            <div class={'subrow' + (props.s.done ? ' done' : '')}>
              <span class="subn">{`Drop ${di + 1}`}</span>
              <MiniStepper
                value={d().w}
                step={props.ctx.loadStep}
                dec
                onChange={(v) => props.ctx.setDropField(props.i, di, 'w', v)}
                snapWeightStep
                say={(x) => say(`Drop ${di + 1}`, nameIn(props.ctx.col1.hd, x))}
                stepLoad={props.ctx.stepLoad}
              />
              <MiniStepper
                value={d().r}
                step={1}
                dec={false}
                onChange={(v) => props.ctx.setDropField(props.i, di, 'r', v)}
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
            <PlateLine ctx={props.ctx} rowKey={props.i + ':d' + di} />
          </>
        )}
      </For>
      <For each={clustersOf(props.s)} keyed={false}>
        {(c, ci) => (
          <div class={'subrow' + (props.s.done ? ' done' : '')}>
            <span class="subn">{burst(ci)}</span>
            <MiniStepper
              value={c().r}
              step={1}
              dec={false}
              onChange={(v) => props.ctx.setClusterField(props.i, ci, v)}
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
      <Show when={props.ctx.wc.setShortcuts}>
        <div {...sx('setextra', componentStyles.setextra)}>
          <Show when={!isRestPauseSet(props.s)}>
            <button
              class="chip add"
              aria-label={props.ctx.inSet(props.s, props.i, '+ Drop')}
              onClick={() => props.ctx.addDropRow(props.i)}
            >
              <Icon name="arrowDown" />+ Drop
            </button>
          </Show>
          <Show when={!isDropSet(props.s)}>
            <button
              class="chip add"
              aria-label={props.ctx.inSet(props.s, props.i, isClusterSet(props.s) ? '+ Mini-set' : '+ Burst')}
              onClick={() => props.ctx.addBurstRow(props.i)}
            >
              <Icon name="bolt" />
              {isClusterSet(props.s) ? '+ Mini-set' : '+ Burst'}
            </button>
          </Show>
        </div>
      </Show>
    </>
  )
}
