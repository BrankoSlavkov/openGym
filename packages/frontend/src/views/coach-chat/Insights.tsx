/** @jsxImportSource @solidjs/web */
// The numbers the Coach read, drawn: how much and how often, where the body weight went,
// which lifts moved, which body parts got the work. Computed on the device for the window the
// proposal names, so the picture under a suggestion is the evidence behind it, not decoration.
import { createMemo, For, Show } from 'solid-js'
import type { ProfileState } from '../../store/useStore.ts'
import { fmtNum } from '../../lib/format.ts'
import { insightsFor, type DateWindow } from '../../lib/coach-insights.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { COACH_FIELDS } from '../../components/coach/coach-fields.ts'
import Icon from '../../components/Icon.solid.tsx'
import LineChart from '../../components/LineChart.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { kfmt } from './format.ts'
import { typed } from './proposal-data.ts'
import Tile from './Tile.solid.tsx'

const BP_LABEL: Record<string, string | undefined> = {
  back: 'Back muscles',
  cardio: 'Cardio',
  chest: 'Chest',
  'lower arms': 'Forearms',
  'lower legs': 'Calves',
  neck: 'Neck',
  shoulders: 'Shoulders',
  'upper arms': 'Arms',
  'upper legs': 'Legs',
  waist: 'Core',
  other: 'Other',
}

export default function Insights(props: { S: ProfileState; window: DateWindow | null | undefined }) {
  const S = createProfileView(() => props.S, COACH_FIELDS.insights)
  const win = createMemo(() => props.window)
  const ins = createMemo(() => insightsFor(S(), win() || {}))
  const bw = () => ins().bodyweight
  const bwDelta = () => bw().delta ?? 0
  const goal = () => {
    const g = bw().goal
    return g != null ? ` · goal ${fmtNum(g)}` : ''
  }
  const bodyParts = createMemo(() => {
    const all = ins().bodyParts
    const max = all[0]?.sets || 1
    return all.slice(0, 6).map((b) => ({
      label: BP_LABEL[b.bp] || b.bp,
      sets: b.sets,
      width: Math.max(4, Math.round((b.sets / max) * 100)) + '%',
    }))
  })
  return (
    <Show when={ins().sessions || bw().points.length}>
      <div {...sx(null, cc.ins)}>
        <div {...sx(null, cc.tiles)}>
          <Tile v={ins().sessions} l="Sessions" />
          <Tile v={ins().minutes ?? '–'} l="Min / session" />
          <Tile v={ins().volume ? kfmt(ins().volume) : '–'} l={`Volume (${S().unit})`} />
          <Tile v={ins().sets} l="Sets" />
        </div>

        <Show when={bw().points.length > 1}>
          <div {...sx(null, cc.block)}>
            <div {...sx(null, cc.blockHead)}>
              <span {...sx(null, cc.blockHeadFirst)}>Body weight</span>
              <span {...sx(null, cc.delta, bwDelta() > 0 && cc.deltaUp, bwDelta() < 0 && cc.deltaDown)}>
                {bwDelta() > 0 ? '+' : ''}
                {fmtNum(bwDelta())} {S().unit}
                {goal()}
              </span>
            </div>
            <div {...sx('chart', cc.chart)}>
              <LineChart points={bw().points} h={120} unit={S().unit} goal={bw().goal} axes={true} />
            </div>
          </div>
        </Show>

        <Show when={ins().strength.length}>
          <div {...sx(null, cc.block)}>
            <div {...sx(null, cc.blockHead)}>
              <span {...sx(null, cc.blockHeadFirst)}>Estimated 1RM</span>
              <span {...sx('dim', cc.blockHeadLast, cc.headDim)}>first → last session</span>
            </div>
            <For each={ins().strength} keyed={false}>
              {(x) => (
                <div {...sx(null, cc.row)}>
                  <span {...sx(null, cc.rowName, !!typed(x().id) && pcard.ownName)}>{x().name}</span>
                  <span {...sx(null, cc.rowValue)}>
                    <span {...sx('tag', cc.rowValueTag)}>{fmtNum(x().first)}</span>
                    <Icon name="chevronRight" {...sx(null, cc.rowValueIcon)} />
                    <span {...sx('tag acc', cc.rowValueTag)}>{fmtNum(x().last)}</span>
                  </span>
                  <span {...sx(null, cc.delta, x().delta > 0 && cc.deltaUp, x().delta < 0 && cc.deltaDown)}>
                    {x().delta > 0 ? '▲' : x().delta < 0 ? '▼' : '•'} {Math.abs(x().pct)}%
                  </span>
                </div>
              )}
            </For>
          </div>
        </Show>

        <Show when={bodyParts().length}>
          <div {...sx(null, cc.block)}>
            <div {...sx(null, cc.blockHead)}>
              <span {...sx(null, cc.blockHeadFirst)}>Work sets by body part</span>
            </div>
            <For each={bodyParts()} keyed={false}>
              {(b) => (
                <div {...sx(null, cc.bar)}>
                  <span {...sx(null, cc.barLabel)}>{b().label}</span>
                  <span {...sx(null, cc.barTrack)}>
                    <i {...sx(null, cc.barFill)} style={{ width: b().width }} />
                  </span>
                  <span {...sx(null, cc.barValue)}>{b().sets}</span>
                </div>
              )}
            </For>
          </div>
        </Show>
      </div>
    </Show>
  )
}
