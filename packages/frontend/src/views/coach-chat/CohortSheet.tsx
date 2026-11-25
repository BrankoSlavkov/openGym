import { useEffect, useState } from 'react'
import * as stylex from '@stylexjs/stylex'
import { fmtNum } from '../../lib/format.ts'
import { cohortStats, setCohortShare } from '../../lib/coach-api.ts'
import { requestErrorText } from '../../lib/request-error.ts'
import { Switch, Section, Row } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import Tile from './Tile.tsx'
import type { CohortView } from './proposal-data.ts'
import type { ProfileState } from '../../store/useStore.ts'
import type { Toast } from './types.ts'

/**
 * How you sit against everyone else on this instance — medians only, at least three people
 * sharing, nothing that identifies anyone. The admin turns it on for the instance; each person
 * turns it on for themselves; a person who does not share sees nothing either.
 */
export default function CohortSheet({ S, toast }: { S: ProfileState; toast: Toast }) {
  const [d, setD] = useState<CohortView | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () =>
    cohortStats()
      .then(setD)
      .catch((e: unknown) => {
        toast(requestErrorText(e, {}, 'Could not load'))
        setD({ ok: false })
      })
  useEffect(() => {
    void load()
  }, [])
  const share = async (v: boolean) => {
    setBusy(true)
    try {
      // The server keeps who shares (POST /api/coach/cohort/share); `load` reads it back. This
      // used to write the boolean into S.coach.share as well, which is the map of what the Coach
      // may read (CoachSees.tsx), so a tap here reset those choices.
      await setCohortShare(v)
      await load()
    } catch (e) {
      toast(requestErrorText(e, {}, 'Could not save'))
    }
    setBusy(false)
  }
  const sharing = !!d?.sharing
  return (
    <div {...stylex.props(cc.menu)}>
      <h3>Compare with others here</h3>
      <Section footer="Only medians across everyone who shares, never a name, a body weight or a single session. Turning this off removes you from the numbers immediately.">
        <Row
          icon="person"
          iconTint="var(--teal)"
          title="Include me"
          subtitle={sharing ? 'Your lifts count towards the medians' : 'Off. You see nothing and share nothing'}
        >
          <Switch checked={sharing} disabled={busy || !d} onChange={share} />
        </Row>
      </Section>
      {!d && <div {...sx(null, cc.empty)}>Loading…</div>}
      {d && sharing && !d.ok && (
        <div {...sx(null, cc.empty)}>
          {d.people != null
            ? `Not enough people are sharing yet (${d.people} of ${d.minPeople} needed). Rope in your gym mates!`
            : 'Not available right now.'}
        </div>
      )}
      {d && sharing && d.ok && (
        <div {...sx(null, cc.ins, cc.insFlush)}>
          <div {...sx(null, cc.tiles)}>
            <Tile v={d.people} l="People" />
            <Tile v={fmtNum(d.sessionsPerWeek?.you ?? 0)} l="Your sessions / wk" />
            <Tile v={fmtNum(d.sessionsPerWeek?.median ?? 0)} l="Median / wk" />
            <Tile v={d.rankPct != null ? d.rankPct + '%' : '–'} l="Your strength rank" />
          </div>
          {!!d.exercises?.length && (
            <div {...sx(null, cc.block)}>
              <div {...sx(null, cc.blockHead)}>
                <span {...sx(null, cc.blockHeadFirst)}>Estimated 1RM, you vs. median</span>
                <span {...sx('dim', cc.blockHeadLast, cc.headDim)}>{S.unit}</span>
              </div>
              {d.exercises.map((x) => {
                const median = x.median ?? 0
                const max = Math.max(median, x.you || 0) || 1
                return (
                  <div key={x.id} {...sx(null, cc.cmp)}>
                    <div {...sx(null, cc.cmpHead)}>
                      <span>{x.name}</span>
                      <span {...sx('dim', cc.cmpHeadDim)}>{x.people} people</span>
                    </div>
                    <div {...sx(null, cc.cmpBar)}>
                      <i
                        {...sx(null, cc.cmpFill, cc.cmpFillYou)}
                        style={{ width: Math.round(((x.you || 0) / max) * 100) + '%' }}
                      />
                      <span {...sx(null, cc.cmpLabel)}>You · {x.you != null ? fmtNum(x.you) : '–'}</span>
                    </div>
                    <div {...sx(null, cc.cmpBar)}>
                      <i {...sx(null, cc.cmpFill)} style={{ width: Math.round((median / max) * 100) + '%' }} />
                      <span {...sx(null, cc.cmpLabel)}>Median · {fmtNum(median)}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {!d.exercises?.length && (
            <div {...sx(null, cc.empty)}>No exercise is trained by three or more people yet.</div>
          )}
        </div>
      )}
      <div style={{ height: 10 }} />
    </div>
  )
}
