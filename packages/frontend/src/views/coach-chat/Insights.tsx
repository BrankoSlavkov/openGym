import { useMemo } from 'react'
import { fmtNum } from '../../lib/format.ts'
import { insightsFor } from '../../lib/coach-insights.ts'
import Icon from '../../components/Icon.tsx'
import LineChart from '../../components/LineChart.tsx'
import { sx } from '../../lib/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { typed } from './proposal-data.ts'
import { kfmt } from './format.ts'
import Tile from './Tile.tsx'
import type { DateWindow } from '../../lib/coach-insights.ts'
import type { ProfileState } from '../../store/useStore.ts'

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
const bpLabel = (bp: string) => BP_LABEL[bp] || bp

/**
 * The numbers the Coach read, drawn: how much and how often, where the body weight went,
 * which lifts moved, which body parts got the work. Computed on the device for the window the
 * proposal names, so the picture under a suggestion is the evidence behind it, not decoration.
 */
interface InsightsProps {
  S: ProfileState
  window: DateWindow | null | undefined
  compact?: boolean
}

export default function Insights({ S, window: win, compact }: InsightsProps) {
  const ins = useMemo(() => insightsFor(S, win || {}), [S, win?.from, win?.to])
  if (!ins.sessions && !ins.bodyweight.points.length) return null
  const maxBp = ins.bodyParts[0]?.sets || 1
  const bw = ins.bodyweight
  const bwDelta = bw.delta ?? 0
  return (
    <div {...sx(null, cc.ins)}>
      <div {...sx(null, cc.tiles)}>
        <Tile v={ins.sessions} l="Sessions" />
        <Tile v={ins.minutes != null ? ins.minutes : '–'} l="Min / session" />
        <Tile v={ins.volume ? kfmt(ins.volume) : '–'} l={`Volume (${S.unit})`} />
        <Tile v={ins.sets} l="Sets" />
      </div>

      {bw.points.length > 1 && (
        <div {...sx(null, cc.block)}>
          <div {...sx(null, cc.blockHead)}>
            <span {...sx(null, cc.blockHeadFirst)}>Body weight</span>
            <span {...sx(null, cc.delta, bwDelta > 0 && cc.deltaUp, bwDelta < 0 && cc.deltaDown)}>
              {bwDelta > 0 ? '+' : ''}
              {fmtNum(bwDelta)} {S.unit}
              {bw.goal != null ? ` · ${'goal'} ${fmtNum(bw.goal)}` : ''}
            </span>
          </div>
          <div {...sx('chart', cc.chart)}>
            <LineChart points={bw.points} h={compact ? 96 : 120} unit={S.unit} goal={bw.goal} axes={!compact} />
          </div>
        </div>
      )}

      {!!ins.strength.length && (
        <div {...sx(null, cc.block)}>
          <div {...sx(null, cc.blockHead)}>
            <span {...sx(null, cc.blockHeadFirst)}>Estimated 1RM</span>
            <span {...sx('dim', cc.blockHeadLast, cc.headDim)}>first → last session</span>
          </div>
          {ins.strength.map((x) => (
            <div key={x.id} {...sx(null, cc.row)}>
              <span {...sx(null, cc.rowName, !!typed(x.id) && pcard.ownName)}>{x.name}</span>
              <span {...sx(null, cc.rowValue)}>
                <span {...sx('tag', cc.rowValueTag)}>{fmtNum(x.first)}</span>
                <Icon name="chevronRight" {...sx(null, cc.rowValueIcon)} />
                <span {...sx('tag acc', cc.rowValueTag)}>{fmtNum(x.last)}</span>
              </span>
              <span {...sx(null, cc.delta, x.delta > 0 && cc.deltaUp, x.delta < 0 && cc.deltaDown)}>
                {x.delta > 0 ? '▲' : x.delta < 0 ? '▼' : '•'} {Math.abs(x.pct)}%
              </span>
            </div>
          ))}
        </div>
      )}

      {!!ins.bodyParts.length && !compact && (
        <div {...sx(null, cc.block)}>
          <div {...sx(null, cc.blockHead)}>
            <span {...sx(null, cc.blockHeadFirst)}>Work sets by body part</span>
          </div>
          {ins.bodyParts.slice(0, 6).map((b) => (
            <div key={b.bp} {...sx(null, cc.bar)}>
              <span {...sx(null, cc.barLabel)}>{bpLabel(b.bp)}</span>
              <span {...sx(null, cc.barTrack)}>
                <i {...sx(null, cc.barFill)} style={{ width: Math.max(4, Math.round((b.sets / maxBp) * 100)) + '%' }} />
              </span>
              <span {...sx(null, cc.barValue)}>{b.sets}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
