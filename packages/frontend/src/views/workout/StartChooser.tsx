import { useNavigate } from '../../router/hooks.tsx'
import { useStore } from '../../store/useStore.ts'
import { dayApart, nextSessionIds } from '../../lib/day-sessions.ts'
import { effectiveRoutines, effectiveRoutineIds } from '../../lib/history.ts'
import { todayISO, exCount, DAYN } from '../../lib/format.ts'
import { pinState } from '../../lib/queue.ts'
import { startFlow } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import { startOrPreview } from '../../components/start/start-sheets.ts'

/* ---------- start chooser (no active workout) ---------- */
export default function StartChooser() {
  const nav = useNavigate()
  const S = useStore((s) => s.S)
  // A day trained separately (#908) offers its next session not done yet, as the tab bar's Start
  // does; the combined plan would start every routine of the day as one workout.
  const apart = dayApart(S, todayISO())
  const todayIds = apart ? nextSessionIds(S, todayISO()) || [] : effectiveRoutineIds(S, todayISO())
  const todayRoutines = apart
    ? todayIds.map((id) => S.routines.find((r) => r.id === id)).filter((r) => r !== undefined)
    : effectiveRoutines(S, todayISO())
  const todayName = todayRoutines.map((r) => r.name).join(' + ')
  const todayOvr = S.dayPlan[todayISO()] !== undefined && pinState(S, S.dayPlan[todayISO()]) !== 'done' // a fulfilled pin is no override
  const idSet = new Set(todayIds)
  const others = S.routines.filter((r) => !idSet.has(r.id))
  return (
    <div className="narrow">
      <div className="hdr">
        <div>
          <h1>Start workout</h1>
          <div className="sub">
            {DAYN[new Date().getDay()]} ·{' '}
            {todayRoutines.length ? `today is ${todayName}` : 'rest day, but no one’s stopping you'}
          </div>
        </div>
      </div>
      {todayRoutines.length > 0 && (
        <div className="card" style={{ borderColor: 'var(--acc)' }}>
          <h2 className="accent">
            Today's plan
            {todayOvr ? ' · ' + 'rescheduled' : ''}
          </h2>
          <div className="row between" style={{ marginBottom: 12 }}>
            <div>
              <div className="big">{todayName}</div>
              <div className="muted small">{exCount(todayRoutines.reduce((n, r) => n + r.ex.length, 0))}</div>
            </div>
            <span className="lrow-i" style={{ width: 38, height: 38, borderRadius: 9, fontSize: 'var(--fs-title2)' }}>
              <Icon name={glyphOf(todayRoutines[0]?.emoji)} />
            </span>
          </div>
          <Button variant="primary" icon="play" onClick={() => startOrPreview(todayIds)}>
            {`Start ${todayName}`}
          </Button>
        </div>
      )}
      {others.length > 0 && (
        <>
          <h4 className="sec">Other routines</h4>
          <div className="list">
            {others.map((r) => (
              <div key={r.id} className="item" onClick={() => startOrPreview([r.id])}>
                <span className="lrow-i">
                  <Icon name={glyphOf(r.emoji)} />
                </span>
                <div className="grow">
                  <div className="tt">{r.name}</div>
                  <div className="ss">{exCount(r.ex.length)}</div>
                </div>
                <span className="tag acc">Start</span>
              </div>
            ))}
          </div>
        </>
      )}
      <div style={{ height: 14 }} />
      <Button icon="shuffle" onClick={() => startFlow([])}>
        Freestyle workout (pick as you go)
      </Button>
      {!S.routines.length && (
        <>
          <div style={{ height: 10 }} />
          <Button variant="primary" onClick={() => nav('/plan')}>
            Build a plan first
          </Button>
        </>
      )}
    </div>
  )
}
