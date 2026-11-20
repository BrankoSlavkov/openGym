// One member as a trainer or gym lead sees them (views/Trainer.jsx), and as the member sees
// themselves in "See what Marco sees" (views/MyTrainer.jsx): the same component on the same
// projection, so the preview cannot drift from the truth. Only the categories the member shared
// arrive at all; everything below renders from what is there and says plainly what is not.
import { componentStyles } from './TrainerMember.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './TrainerMember.styles.ts'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type {
  Levels,
  MemberDetail,
  ProjectedEntry,
  ProjectedRoutine,
  ProjectedWeighIn,
  ProjectedWorkout,
  TrainerComment,
} from './trainer-types.ts'
import type { CustomExerciseName, MemberFlag } from '../lib/trainer-api.ts'
import { fmtDate, fmtDaysAgo, fmtNum, todayISO, weekOrder } from '../lib/format.ts'
import { CATEGORY_IDS } from '../lib/sharing-scopes.ts'
import { categoryLabel } from '../lib/sharing-api.ts'
import { exName, flagText, changeLines, weekdayName, initials, tintOf } from '../lib/trainer-api.ts'
import { Segmented, Button } from './ui.tsx'
import Icon from './Icon.tsx'
import TrainerPhotos from './TrainerPhotos.tsx'

const TAB_CATS: Record<string, string[]> = {
  overview: ['metrics', 'bodyweight'],
  workouts: ['workouts'],
  plan: ['plans'],
  body: ['bodyweight', 'measurements'],
  notes: ['notes'],
}

export function Avatar({
  id,
  name,
  size = 40,
}: {
  id: string | number | null | undefined
  name: string | null | undefined
  size?: number
}) {
  return (
    <span
      className="tr-av"
      style={{ '--tint': tintOf(id), width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}

// Sessions per week as bars, the last one this week. Numbers on top, so it reads without a legend.
function WeekBars({ weeks }: { weeks: { week: string; sessions: number }[] }) {
  const max = Math.max(1, ...weeks.map((w) => w.sessions))
  return (
    <div
      className={'tr-bars ' + stylex.props(styles.trBars).className}
      role="img"
      aria-label={`Sessions per week, last ${weeks.length} weeks: ${weeks.map((w) => w.sessions).join(', ')}`}
    >
      {weeks.map((w, i) => (
        <div key={w.week} className={'tr-bar' + (i === weeks.length - 1 ? ' now' : '')}>
          <span className={'tr-bar-n ' + stylex.props(styles.trBarN).className}>{w.sessions || ''}</span>
          <span
            className="tr-bar-f"
            style={{ height: `${Math.max(w.sessions ? 10 : 3, Math.round((w.sessions / max) * 100))}%` }}
          />
          <span className={'tr-bar-l ' + stylex.props(styles.trBarL).className}>
            {fmtDate(w.week).replace(/\s.*/, '')}
          </span>
        </div>
      ))}
    </div>
  )
}

// The weight line of the last entries, scaled to its own range.
function Spark({ points }: { points: ProjectedWeighIn[] }) {
  if (points.length < 2) return null
  const ws = points.map((p) => p.w),
    lo = Math.min(...ws),
    hi = Math.max(...ws),
    span = hi - lo || 1
  const d = points
    .map((p, i) => `${((i / (points.length - 1)) * 100).toFixed(2)},${(36 - ((p.w - lo) / span) * 32 - 2).toFixed(2)}`)
    .join(' ')
  return (
    <svg className="tr-spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={d} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function Tile({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className={'tr-tile ' + stylex.props(styles.trTile).className}>
      <div className={'tr-tile-l ' + stylex.props(styles.trTileL).className}>{label}</div>
      <div className={'tr-tile-v ' + stylex.props(styles.trTileV).className}>{value}</div>
      {sub && <div className="tr-tile-s">{sub}</div>}
    </div>
  )
}

function Overview({ d }: { d: MemberDetail }) {
  const m = d.metrics,
    bw = d.bodyweight
  const today = d.today || todayISO()
  const lastWeigh = bw?.entries?.[bw.entries.length - 1]
  return (
    <>
      {m && (
        <div className={'tr-tiles ' + stylex.props(styles.trTiles).className}>
          <Tile label="Last workout" value={m.lastWorkout ? fmtDaysAgo(m.lastWorkout, today) : 'Not yet'} />
          <Tile label="Streak" value={`${m.streak ?? 0} wk`} />
          <Tile
            label="This week"
            value={m.week ? (m.week.planned ? `${m.week.done} / ${m.week.planned}` : String(m.week.done)) : '–'}
            sub={m.week?.planned ? 'done of planned' : null}
          />
          <Tile label="Per week" value={fmtNum(m.perWeek ?? 0)} sub="last 4 weeks" />
        </div>
      )}
      {m?.flags && m.flags.length > 0 && (
        <div className="tr-flags tr-flags-wide">
          {m.flags.map((f) => (
            <FlagPill key={f.kind} f={f} exNames={d.customEx} />
          ))}
        </div>
      )}
      {m?.stats?.weeks && (
        <div className="tr-card">
          <div className="tr-card-t">Sessions per week</div>
          <WeekBars weeks={m.stats.weeks} />
        </div>
      )}
      {m?.stats?.lifts && m.stats.lifts.length > 0 && (
        <div className="tr-card">
          <div className="tr-card-t">Best estimated 1RM, last 120 days</div>
          {m.stats.lifts.map((l) => {
            const pct = l.before ? Math.round(((l.e1rm - l.before) / l.before) * 100) : null
            return (
              <div key={l.id} className="tr-line">
                <span className={'tr-line-t ' + stylex.props(styles.trLineT).className}>
                  {exName(l.id, d.customEx)}
                </span>
                <span className="tr-line-v">
                  {fmtNum(l.e1rm)} {d.unit}
                  {pct != null && pct !== 0 && (
                    <b className={pct > 0 ? 'up' : 'down'}>
                      {' '}
                      {pct > 0 ? '+' : ''}
                      {pct}%
                    </b>
                  )}
                </span>
              </div>
            )
          })}
        </div>
      )}
      {bw && lastWeigh && (
        <div className="tr-card">
          <div className="tr-card-t">Body weight</div>
          <div className={'tr-weight ' + stylex.props(componentStyles.trWeight).className}>
            <div>
              <span className={'tr-weight-v ' + stylex.props(styles.trWeightV).className}>
                {fmtNum(lastWeigh.w)}
              </span>{' '}
              <span className="muted">{d.unit}</span>
              <div className="tr-tile-s">
                {fmtDate(lastWeigh.d)}
                {bw.targetW ? ' · ' + `Goal ${fmtNum(bw.targetW)} ${d.unit}` : ''}
              </div>
            </div>
            <Spark points={bw.entries.slice(-30)} />
          </div>
        </div>
      )}
      {!m && !bw && <p className="tr-empty">No key numbers shared. The other tabs show what is.</p>}
    </>
  )
}

export function FlagPill({ f, exNames }: { f: MemberFlag; exNames?: CustomExerciseName[] }) {
  const x = flagText(f, exNames)
  return (
    <span className={'tr-pill ' + x.tone}>
      <Icon name={x.icon} />
      {x.text}
    </span>
  )
}

function bestSet(e: ProjectedEntry) {
  let best: { w: number; r: number } | null = null
  for (const s of e.sets || []) {
    if (s.phase === 'warmup' || s.warmup) continue
    const w = s.sides ? Math.max(Number(s.sides.L?.w) || 0, Number(s.sides.R?.w) || 0) : Number(s.w) || 0
    const r = s.sides ? Math.max(Number(s.sides.L?.r) || 0, Number(s.sides.R?.r) || 0) : Number(s.r) || 0
    if (!best || w * (1 + r / 30) > best.w * (1 + best.r / 30)) best = { w, r }
  }
  return best
}

type WorkoutHandler = ((w: ProjectedWorkout) => void) | null | undefined

function WorkoutCard({
  w,
  d,
  comments,
  onComment,
  onEdit,
}: {
  w: ProjectedWorkout
  d: MemberDetail
  comments: TrainerComment[]
  onComment: WorkoutHandler
  onEdit: WorkoutHandler
}) {
  const [open, setOpen] = useState(false)
  const mine = comments.filter((c) => c.workoutId === String(w.id))
  return (
    <div className="tr-card tr-wo">
      <button
        className={'tr-wo-h ' + stylex.props(componentStyles.trWoH).className}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span className={'tr-wo-d ' + stylex.props(styles.trWoD).className}>{fmtDate(w.d)}</span>
        <span className={'tr-wo-n ' + stylex.props(styles.trWoN).className}>{w.name || 'Workout'}</span>
        <span className={'tr-wo-m ' + stylex.props(styles.trWoM).className}>
          {[w.mins ? `${w.mins} min` : null, w.volume ? `${fmtNum(w.volume)} ${d.unit}` : null, `${w.sets} sets`]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {w.prs && w.prs.length > 0 && (
          <span className="tr-pill good">
            <Icon name="trophy" />
            {`PRs: ${w.prs.length}`}
          </span>
        )}
        <Icon name={open ? 'chevronUp' : 'chevronDown'} className={'tr-wo-c ' + stylex.props(styles.trWoC).className} />
      </button>
      {open && (
        <div className={'tr-wo-b ' + stylex.props(styles.trWoB).className}>
          {w.entries.map((e, i) => {
            const b = bestSet(e)
            return (
              <div key={i} className="tr-line">
                <span className={'tr-line-t ' + stylex.props(styles.trLineT).className}>
                  {exName(e.id, d.customEx)}
                  {w.prs?.includes(String(e.id)) && (
                    <Icon name="trophy" className={'tr-pr ' + stylex.props(styles.trPr).className} />
                  )}
                </span>
                <span className="tr-line-v">
                  {b ? `${fmtNum(b.w)} × ${b.r}` : '–'}{' '}
                  <span className="muted">
                    {`${e.sets.filter((s) => s.done && s.phase !== 'warmup' && !s.warmup).length} sets`}
                  </span>
                </span>
                {e.note && <span className={'tr-note ' + stylex.props(styles.trNote).className}>{e.note}</span>}
              </div>
            )
          })}
          {w.note && <p className={'tr-note ' + stylex.props(styles.trNote).className}>{w.note}</p>}
        </div>
      )}
      {mine.map((c) => (
        <div key={c.id} className="tr-comment">
          <Icon name="chat" />
          <span>{c.text}</span>
          <span className="tr-tile-s">{c.seen ? 'Seen' : 'Sent'}</span>
        </div>
      ))}
      {w._by && <div className={'tr-by ' + stylex.props(styles.trBy).className}>{`Logged by ${w._by.name}`}</div>}
      {w._edit && (
        <div className={'tr-by ' + stylex.props(styles.trBy).className}>{`Corrected by ${w._edit.name}`}</div>
      )}
      {(onComment || onEdit) && (
        <div className="tr-wo-a">
          {onComment && (
            <Button variant="plain" size="xs" icon="chat" onClick={() => onComment(w)}>
              Comment
            </Button>
          )}
          {onEdit && (
            <Button variant="plain" size="xs" icon="pencil" onClick={() => onEdit(w)}>
              Correct
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function Workouts({
  d,
  onComment,
  onEdit,
  onLog,
  onMore,
  more,
  levels,
}: {
  d: MemberDetail
  onComment: WorkoutHandler
  onEdit: WorkoutHandler
  onLog: (() => void) | null | undefined
  onMore: (() => void) | null | undefined
  more: boolean | undefined
  levels: Levels
}) {
  const list = d.workouts?.list || []
  const log = onLog && (
    <Button variant="tinted" icon="plus" onClick={onLog}>
      {levels?.workouts === 'apply' ? 'Log a workout' : 'Suggest a workout'}
    </Button>
  )
  if (!list.length)
    return (
      <>
        <p className="tr-empty">No workouts yet. Everyone starts somewhere.</p>
        {log}
      </>
    )
  return (
    <>
      {log}
      {list.map((w) => (
        <WorkoutCard key={w.id} w={w} d={d} comments={d.comments || []} onComment={onComment} onEdit={onEdit} />
      ))}
      {d.workouts?.next && onMore && (
        <Button onClick={onMore} disabled={more}>
          Show older
        </Button>
      )}
    </>
  )
}

function Plan({
  d,
  onAssign,
  onRemove,
  levels,
}: {
  d: MemberDetail
  onAssign: (() => void) | null | undefined
  onRemove: ((r: ProjectedRoutine) => void) | null | undefined
  levels: Levels
}) {
  const p = d.plans
  if (!p) return null
  const name = (id: string) => p.routines.find((r) => r.id === id)?.name
  const order = weekOrder(p.weekStart === 0 ? 0 : 1)
  return (
    <>
      <div className="tr-card">
        <div className="tr-card-t">Week plan</div>
        <div className={'tr-week-grid ' + stylex.props(styles.trWeekGrid).className}>
          {order.map((day) => {
            const v = p.week?.[day]
            const ids = Array.isArray(v) ? v : v ? [v] : []
            return (
              <div key={day} className={'tr-day' + (ids.length ? ' on' : '')}>
                <span className={'tr-day-n ' + stylex.props(styles.trDayN).className}>
                  {weekdayName(day).slice(0, 3)}
                </span>
                <span className="tr-day-r">{ids.map(name).filter(Boolean).join(', ') || 'Rest'}</span>
              </div>
            )
          })}
        </div>
        {!!p.queue && <div className="tr-tile-s">Uses a queue: sessions move to the next free day.</div>}
      </div>
      <div className="tr-card">
        <div className="tr-card-t">Routines</div>
        {!p.routines.length && <p className="tr-empty">No routines yet.</p>}
        {p.routines.map((r) => (
          <div key={r.id} className="tr-line">
            <span className={'tr-line-t ' + stylex.props(styles.trLineT).className}>
              {r.name}
              {r._by && (
                <span className={'tr-badge ' + stylex.props(styles.trBadge).className}>{`from ${r._by.name}`}</span>
              )}
            </span>
            <span className="tr-line-v muted">{`${r.ex.length} exercises`}</span>
            {onRemove && levels?.plans !== 'view' && r.origin?.kind === 'trainer' && (
              <button className="tr-x" onClick={() => onRemove(r)} aria-label={`Remove ${r.name}`}>
                <Icon name="xmark" />
              </button>
            )}
          </div>
        ))}
      </div>
      {onAssign && (
        <Button variant="primary" icon="plus" onClick={onAssign}>
          {levels?.plans === 'apply' ? 'Assign a routine' : 'Suggest a routine'}
        </Button>
      )}
    </>
  )
}

function Body({
  d,
  onWeigh,
  onMeasure,
  levels,
}: {
  d: MemberDetail
  onWeigh: (() => void) | null | undefined
  onMeasure: (() => void) | null | undefined
  levels: Levels
}) {
  const bw = d.bodyweight,
    ms = d.measurements
  return (
    <>
      {bw && (
        <div className="tr-card">
          <div className="tr-card-t">Body weight</div>
          {!bw.entries.length && <p className="tr-empty">No weigh-ins yet.</p>}
          {bw.entries.length > 1 && <Spark points={bw.entries.slice(-60)} />}
          {bw.entries
            .slice(-8)
            .reverse()
            .map((e) => (
              <div key={e.d} className="tr-line">
                <span className={'tr-line-t ' + stylex.props(styles.trLineT).className}>
                  {fmtDate(e.d)}
                  {e._by && (
                    <span className={'tr-badge ' + stylex.props(styles.trBadge).className}>{`from ${e._by.name}`}</span>
                  )}
                </span>
                <span className="tr-line-v">
                  {fmtNum(e.w)} {d.unit}
                </span>
              </div>
            ))}
          {onWeigh && levels?.bodyweight !== 'view' && (
            <div className="tr-wo-a">
              <Button size="sm" icon="scale" onClick={onWeigh}>
                {levels?.bodyweight === 'apply' ? 'Log a weigh-in' : 'Suggest a weigh-in'}
              </Button>
            </div>
          )}
        </div>
      )}
      {ms && (
        <div className="tr-card">
          <div className="tr-card-t">Body measurements</div>
          {!ms.entries.length && <p className="tr-empty">No check-ins yet.</p>}
          {ms.entries
            .slice(-5)
            .reverse()
            .map((e) => (
              <div key={e.d} className="tr-line">
                <span className={'tr-line-t ' + stylex.props(styles.trLineT).className}>{fmtDate(e.d)}</span>
                <span className="tr-line-v muted">
                  {`${Object.keys(e).filter((k) => k !== 'd' && k !== '_by' && typeof e[k] === 'number').length} values`}
                </span>
              </div>
            ))}
          {onMeasure && levels?.measurements !== 'view' && (
            <div className="tr-wo-a">
              <Button size="sm" icon="ruler" onClick={onMeasure}>
                {levels?.measurements === 'apply' ? 'Log a check-in' : 'Suggest a check-in'}
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  )
}

function Notes({ d }: { d: MemberDetail }) {
  const days = Object.entries(d.notes?.days || {}).sort((a, b) => (a[0] < b[0] ? 1 : -1))
  if (!days.length) return <p className="tr-empty">No notes in the last 90 days.</p>
  return (
    <div className="tr-card">
      {days.map(([day, n]) => (
        <div key={day} className="tr-line">
          <span className={'tr-line-t ' + stylex.props(styles.trLineT).className}>{fmtDate(day)}</span>
          <span className="tr-line-v">{n.text || n.tag}</span>
        </div>
      ))}
    </div>
  )
}

const SUGGESTION_STATUS: Record<string, string> = {
  open: 'Waiting for an answer',
  accepted: 'Taken',
  declined: 'Not taken',
  expired: 'Lapsed',
}

function Activity({ d }: { d: MemberDetail }) {
  const rows = [
    ...(d.changes || []).map((c) => ({
      at: c.at,
      icon: 'pencil',
      text: changeLines(c.summary, d.unit).join(', '),
      sub: c.undoneAt ? 'Undone by them' : 'Changed directly',
    })),
    ...(d.suggestions || []).map((s) => ({
      at: s.at,
      icon: 'lightbulb',
      text: changeLines(s.summary, d.unit).join(', '),
      sub:
        (s.status ? SUGGESTION_STATUS[s.status] : undefined) || s.status,
    })),
  ].sort((a, b) => b.at - a.at)
  if (!rows.length) return <p className="tr-empty">Nothing from you yet. Assign a routine or leave a comment.</p>
  return (
    <div className="tr-card">
      {rows.map((r, i) => (
        <div key={i} className="tr-line">
          <span className={'tr-line-t ' + stylex.props(styles.trLineT).className}>
            <Icon name={r.icon} className={'tr-line-i ' + stylex.props(styles.trLineI).className} />
            {r.text}
          </span>
          <span className="tr-line-v muted">
            {r.sub} · {fmtDate(new Date(r.at).toISOString().slice(0, 10))}
          </span>
        </div>
      ))}
    </div>
  )
}

/**
 * `d` is a projection (GET /api/trainer/member or /api/sharing/preview). The handlers are optional:
 * without them the view is read-only (the member's preview, a gym lead).
 */
export interface TrainerMemberProps {
  d: MemberDetail
  onBack?: (() => void) | null
  onComment?: WorkoutHandler
  onEdit?: WorkoutHandler
  onLog?: (() => void) | null
  onAssign?: (() => void) | null
  onWeigh?: (() => void) | null
  onMeasure?: (() => void) | null
  onRemoveRoutine?: ((r: ProjectedRoutine) => void) | null
  onDisconnect?: (() => void) | null
  onMore?: (() => void) | null
  more?: boolean
  preview?: boolean
}

export default function TrainerMember({
  d,
  onBack,
  onComment,
  onEdit,
  onLog,
  onAssign,
  onWeigh,
  onMeasure,
  onRemoveRoutine,
  onDisconnect,
  onMore,
  more,
  preview = false,
}: TrainerMemberProps) {
  const shared = useMemo(() => new Set<string>(d.shared || []), [d])
  const tabs = useMemo(
    () =>
      [
        { value: 'overview', label: 'Overview' },
        shared.has('workouts') && { value: 'workouts', label: 'Workouts' },
        shared.has('plans') && { value: 'plan', label: 'Plan' },
        (shared.has('bodyweight') || shared.has('measurements')) && { value: 'body', label: 'Body' },
        shared.has('notes') && { value: 'notes', label: 'Notes' },
        !preview && { value: 'activity', label: 'You' },
      ].filter((t): t is { value: string; label: string } => !!t),
    [shared, preview],
  )
  const [tab, setTab] = useState('overview')
  useEffect(() => {
    if (!tabs.some((x) => x.value === tab)) setTab('overview')
  }, [tabs])
  const notShared = CATEGORY_IDS.filter((c) => !shared.has(c))
  const levels: Levels = d.levels || {}
  const gym = (d.grants || []).find((g) => g.gym)?.gym
  return (
    <div className="tr-detail">
      <div className={'tr-dh ' + stylex.props(componentStyles.trDh).className}>
        {onBack && (
          <button className="iconbtn tr-back" onClick={onBack} aria-label="Back">
            <Icon name="chevronLeft" />
          </button>
        )}
        <Avatar id={d.member?.id} name={d.member?.name} size={52} />
        <div className={'tr-dh-t ' + stylex.props(styles.trDhT).className}>
          <h2>{d.member?.name}</h2>
          <div className="sub">
            {preview ? 'This is exactly what they see.' : gym ? `At ${gym.name}` : 'Private client'}
          </div>
        </div>
      </div>
      {tabs.length > 1 && (
        <Segmented
          className={'tr-tabs ' + stylex.props(componentStyles.trTabs).className}
          options={tabs}
          value={tab}
          onChange={setTab}
        />
      )}
      <div className={'tr-pane ' + stylex.props(componentStyles.trPane).className} key={tab}>
        {tab === 'overview' && <Overview d={d} />}
        {tab === 'workouts' && (
          <Workouts
            d={d}
            onComment={onComment}
            onEdit={onEdit}
            onLog={onLog}
            onMore={onMore}
            more={more}
            levels={levels}
          />
        )}
        {tab === 'plan' && d.plans && <Plan d={d} onAssign={onAssign} onRemove={onRemoveRoutine} levels={levels} />}
        {tab === 'body' && <Body d={d} onWeigh={onWeigh} onMeasure={onMeasure} levels={levels} />}
        {tab === 'notes' && <Notes d={d} />}
        {tab === 'activity' && <Activity d={d} />}
        {tab === 'overview' && shared.has('photos') && (
          <TrainerPhotos photos={d.photos} memberId={preview ? null : d.member?.id} />
        )}
      </div>
      {notShared.length > 0 && (
        <p className={'tr-foot ' + stylex.props(styles.trFoot).className}>
          {`Not shared: ${notShared.map(categoryLabel).join(', ')}. ${d.member?.name || ''} decides.`}
        </p>
      )}
      {onDisconnect && (
        <div className={'tr-foot-a ' + stylex.props(styles.trFootA).className}>
          <Button variant="plain" size="sm" icon="signOut" className="tr-danger" onClick={onDisconnect}>
            Disconnect
          </Button>
        </div>
      )}
    </div>
  )
}
export { TAB_CATS }
