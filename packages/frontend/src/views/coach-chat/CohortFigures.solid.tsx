/** @jsxImportSource @solidjs/web */
// The comparison's figures, for someone who shares: the tiles, and each lift beside the median.
import { createMemo, For, Show } from 'solid-js'
import { fmtNum } from '../../lib/format.ts'
import type { CohortView } from '../../components/coach/coach-requests.ts'
import { sx } from '../../solid/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import Tile from './Tile.solid.tsx'

const share = (n: number, max: number) => Math.round((n / max) * 100) + '%'

export default function CohortFigures(props: { d: CohortView; unit: string }) {
  const stats = createMemo(() => (props.d.ok ? props.d : null))
  const lifts = createMemo(() =>
    (stats()?.exercises ?? []).map((x) => {
      const median = x.median ?? 0
      const max = Math.max(median, x.you || 0) || 1
      return {
        ...x,
        youText: x.you != null ? fmtNum(x.you) : '–',
        median,
        youWide: share(x.you || 0, max),
        medianWide: share(median, max),
      }
    }),
  )
  const missing = () => {
    const d = props.d
    return d.people != null && 'minPeople' in d
      ? `Not enough people are sharing yet (${d.people} of ${d.minPeople} needed). Rope in your gym mates!`
      : 'Not available right now.'
  }
  return (
    <Show when={stats()} fallback={<div {...sx(null, cc.empty)}>{missing()}</div>}>
      {(d) => (
        <div {...sx(null, cc.ins, cc.insFlush)}>
          <div {...sx(null, cc.tiles)}>
            <Tile v={d().people} l="People" />
            <Tile v={fmtNum(d().sessionsPerWeek?.you ?? 0)} l="Your sessions / wk" />
            <Tile v={fmtNum(d().sessionsPerWeek?.median ?? 0)} l="Median / wk" />
            <Tile v={d().rankPct != null ? d().rankPct + '%' : '–'} l="Your strength rank" />
          </div>
          <Show
            when={lifts().length}
            fallback={<div {...sx(null, cc.empty)}>No exercise is trained by three or more people yet.</div>}
          >
            <div {...sx(null, cc.block)}>
              <div {...sx(null, cc.blockHead)}>
                <span {...sx(null, cc.blockHeadFirst)}>Estimated 1RM, you vs. median</span>
                <span {...sx('dim', cc.blockHeadLast, cc.headDim)}>{props.unit}</span>
              </div>
              <For each={lifts()} keyed={(x) => x.id}>
                {(x) => (
                  <div {...sx(null, cc.cmp)}>
                    <div {...sx(null, cc.cmpHead)}>
                      <span>{x().name}</span>
                      <span {...sx('dim', cc.cmpHeadDim)}>{x().people} people</span>
                    </div>
                    <div {...sx(null, cc.cmpBar)}>
                      <i {...sx(null, cc.cmpFill, cc.cmpFillYou)} style={{ width: x().youWide }} />
                      <span {...sx(null, cc.cmpLabel)}>You · {x().youText}</span>
                    </div>
                    <div {...sx(null, cc.cmpBar)}>
                      <i {...sx(null, cc.cmpFill)} style={{ width: x().medianWide }} />
                      <span {...sx(null, cc.cmpLabel)}>Median · {fmtNum(x().median)}</span>
                    </div>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </div>
      )}
    </Show>
  )
}
