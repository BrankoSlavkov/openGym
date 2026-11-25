import { useMemo } from 'react'
import { fmtDate, fmtNum } from '../../lib/format.ts'
import { sessionInsights } from '../../lib/coach-insights.ts'
import Icon from '../../components/Icon.tsx'
import { sx } from '../../lib/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { debriefWorkoutOf, typed } from './proposal-data.ts'
import { kfmt } from './format.ts'
import Tile from './Tile.tsx'
import type { CoachProposalLike } from '../../lib/coach.ts'
import type { ProfileState } from '../../store/useStore.ts'

/** What a debrief shows: from the waiting proposal, or a logged one. */
type DebriefData = Pick<CoachProposalLike, 'score' | 'workout' | 'highlights' | 'watch' | 'nextTime'>

export default function DebriefBody({ p, S }: { p: DebriefData; S: ProfileState }) {
  const w = debriefWorkoutOf(p.workout)
  const live = useMemo(() => sessionInsights(S, (S.workouts || []).find((x) => x.id === w.id) || null), [S, w.id])
  const score = p.score != null && Number.isFinite(p.score) ? Math.max(1, Math.min(10, p.score)) : null
  return (
    <>
      {score != null && (
        <div {...sx(null, cc.score)}>
          <div {...sx('deb-ring', cc.ring)} style={{ '--pct': score / 10 }}>
            <span {...sx(null, cc.ringValue)}>{score}</span>
            <small {...sx(null, cc.ringOf)}>/10</small>
          </div>
          <div {...sx(null, cc.scoreText)}>
            <b {...sx(null, cc.scoreTitle)}>{scoreWord(score)}</b>
            <span {...sx(null, cc.scoreSub)}>
              {w.name || 'Workout'}
              {w.d ? ' · ' + fmtDate(w.d) : ''}
            </span>
          </div>
        </div>
      )}
      {live && (
        <div {...sx(null, cc.ins)}>
          <div {...sx(null, cc.tiles)}>
            <Tile v={live.now.sets} l="Sets" />
            <Tile v={live.now.minutes != null ? live.now.minutes : '–'} l="Minutes" />
            <Tile v={live.now.volume ? kfmt(live.now.volume) : '–'} l={`Volume (${S.unit})`} />
            <Tile v={live.now.prs || '–'} l="PRs" />
          </div>
          {live.then && (
            <div {...sx(null, cc.cmpLine)}>
              {`vs. last ${w.name || 'session'} on ${fmtDate(live.prevDate)}:`}{' '}
              <Delta v={live.now.volume - live.then.volume} unit={S.unit} label="volume" />
              {live.now.minutes != null && live.then.minutes != null && (
                <Delta v={live.now.minutes - live.then.minutes} unit="min" label="time" />
              )}
            </div>
          )}
          {!!live.lifts.length && (
            <div {...sx(null, cc.block)}>
              <div {...sx(null, cc.blockHead)}>
                <span {...sx(null, cc.blockHeadFirst)}>Best set, estimated 1RM</span>
              </div>
              {live.lifts.slice(0, 6).map((x) => (
                <div key={x.id} {...sx(null, cc.row)}>
                  <span {...sx(null, cc.rowName, !!typed(x.id) && pcard.ownName)}>
                    {x.name} <span {...sx('dim', cc.rowNameDim)}>{`${fmtNum(x.w)}×${x.r}`}</span>
                  </span>
                  <span {...sx(null, cc.rowValue)}>
                    <span {...sx('tag acc', cc.rowValueTag)}>{fmtNum(x.est)}</span>
                  </span>
                  {x.prev != null && (
                    <span {...sx(null, cc.delta, x.est > x.prev && cc.deltaUp, x.est < x.prev && cc.deltaDown)}>
                      {x.est > x.prev ? '▲' : x.est < x.prev ? '▼' : '•'} {fmtNum(Math.abs(x.est - x.prev))}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <DebriefList icon="checkCircle" tint="var(--green)" title="What went well" items={p.highlights} />
      <DebriefList icon="warning" tint="var(--yellow)" title="Worth watching" items={p.watch} />
      <DebriefList icon="arrowUp" tint="var(--acc)" title="Next time" items={p.nextTime} />
    </>
  )
}
const Delta = ({ v, unit, label }: { v: number; unit: string; label: string }) => (
  <span {...sx(null, cc.delta, v > 0 && cc.deltaUp, v < 0 && cc.deltaDown)}>
    {v > 0 ? '+' : ''}
    {fmtNum(v)} {unit} {label}
  </span>
)
const DebriefList = ({
  icon,
  tint,
  title,
  items,
}: {
  icon: string
  tint: string
  title: string
  items: string[] | undefined
}) =>
  !!items?.length && (
    <div {...sx(null, cc.list)}>
      <div {...sx(null, cc.listHead)} style={{ color: tint }}>
        <Icon name={icon} {...sx(null, cc.listHeadIcon)} />
        {title}
      </div>
      {items.map((x, i) => (
        <div key={i} {...sx(null, cc.item)}>
          {x}
        </div>
      ))}
    </div>
  )
const scoreWord = (s: number) =>
  s >= 9 ? 'Excellent session' : s >= 7 ? 'Good session' : s >= 5 ? 'Solid session' : 'Tough session'
