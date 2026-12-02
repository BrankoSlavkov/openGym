/** @jsxImportSource @solidjs/web */
// The session's figures under a debrief, beside the last one of the same name.
import { createMemo, For, Show } from 'solid-js'
import { fmtDate, fmtNum } from '../../lib/format.ts'
import type { sessionInsights } from '../../lib/coach-insights.ts'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { kfmt } from './format.ts'
import { typed } from './proposal-data.ts'
import Tile from './Tile.solid.tsx'

type Figures = NonNullable<ReturnType<typeof sessionInsights>>

export default function DebriefFigures(props: { live: Figures; name: string | undefined; unit: string }) {
  const now = () => props.live.now
  const lifts = createMemo(() => props.live.lifts.slice(0, 6))
  const minutes = (then: Figures['now']) => {
    const a = now().minutes,
      b = then.minutes
    return a != null && b != null ? a - b : null
  }
  return (
    <div {...sx(null, cc.ins)}>
      <div {...sx(null, cc.tiles)}>
        <Tile v={now().sets} l="Sets" />
        <Tile v={now().minutes ?? '–'} l="Minutes" />
        <Tile v={now().volume ? kfmt(now().volume) : '–'} l={`Volume (${props.unit})`} />
        <Tile v={now().prs || '–'} l="PRs" />
      </div>
      <Show when={props.live.then}>
        {(then) => (
          <div {...sx(null, cc.cmpLine)}>
            {`vs. last ${props.name || 'session'} on ${fmtDate(props.live.prevDate)}:`}{' '}
            <Delta v={now().volume - then().volume} unit={props.unit} label="volume" />
            <Show when={minutes(then()) != null}>
              <Delta v={minutes(then()) ?? 0} unit="min" label="time" />
            </Show>
          </div>
        )}
      </Show>
      <Show when={lifts().length}>
        <div {...sx(null, cc.block)}>
          <div {...sx(null, cc.blockHead)}>
            <span {...sx(null, cc.blockHeadFirst)}>Best set, estimated 1RM</span>
          </div>
          <For each={lifts()} keyed={false}>
            {(x) => (
              <div {...sx(null, cc.row)}>
                <span {...sx(null, cc.rowName, !!typed(x().id) && pcard.ownName)}>
                  {x().name} <span {...sx('dim', cc.rowNameDim)}>{`${fmtNum(x().w)}×${x().r}`}</span>
                </span>
                <span {...sx(null, cc.rowValue)}>
                  <span {...sx('tag acc', cc.rowValueTag)}>{fmtNum(x().est)}</span>
                </span>
                <Show when={x().prev != null}>
                  <Moved by={x().est - (x().prev ?? 0)}>{fmtNum(Math.abs(x().est - (x().prev ?? 0)))}</Moved>
                </Show>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}

function Moved(props: { by: number; children: string }) {
  return (
    <span {...sx(null, cc.delta, props.by > 0 && cc.deltaUp, props.by < 0 && cc.deltaDown)}>
      {props.by > 0 ? '▲' : props.by < 0 ? '▼' : '•'} {props.children}
    </span>
  )
}

function Delta(props: { v: number; unit: string; label: string }) {
  return (
    <span {...sx(null, cc.delta, props.v > 0 && cc.deltaUp, props.v < 0 && cc.deltaDown)}>
      {props.v > 0 ? '+' : ''}
      {fmtNum(props.v)} {props.unit} {props.label}
    </span>
  )
}
