// The trainer dashboard (docs/TRAINERS.md): the people who connected to me, what each of them
// shares, who needs a nudge, and one gym's whole picture for its gym lead. Only for sessions that
// train someone or lead a gym (config.trainers.roles); every number on it is a projection the
// server built from what each member chose to share, and it lives in this screen's memory only.
//
//   /trainer            the list (and on a wide screen, the detail beside it)
//   /trainer/m/:id      one member
//   /trainer?gym=<id>   the gym lead's view of that gym
import { componentStyles } from './Trainer.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './Trainer.styles.ts'
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { GetConfig200 } from '../generated/models/index.ts'
import {
  readGym,
  readMember,
  readMembers,
  readOps,
  readOverview,
  type GymOverview,
  type GymRef,
  type MemberDetail,
  type MemberSummary,
  type Person,
  type ProjectedRoutine,
  type ProjectedWorkout,
  type TrainerMemberRow,
  type TrainerMembersList,
  type TrainerOverview,
  type TrainerRequest,
  type WeekCount,
} from '../components/trainer-types.ts'
import { Navigate, useLocation, useNavigate, useParams } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtDaysAgo, todayISO } from '../lib/format.ts'
import { categoryLabel } from '../lib/sharing-api.ts'
import {
  getOverview,
  getMembers,
  getMember,
  getGym,
  sendOps,
  answerRequest,
  dropMember,
  setGymTrainer,
  sortMembers,
  trainerError,
  trainerRoles,
  showsDashboard,
} from '../lib/trainer-api.ts'
import { confirmSheet } from '../sheets.tsx'
import { Section, Row, Button, SearchField, Segmented, Check, TextField, openSelectSheet } from '../components/ui.tsx'
import Icon from '../components/Icon.tsx'
import TrainerMember, { Avatar, FlagPill } from '../components/TrainerMember.tsx'
import {
  InviteSheet,
  GymCodeSheet,
  AssignSheet,
  CommentSheet,
  WeighSheet,
  WorkoutEditSheet,
  WorkoutAddSheet,
  MeasureSheet,
} from '../components/TrainerSheets.tsx'

// Held for this visit of the dashboard only (never stored): going from the list to a member and
// back does not fetch the list again for a few seconds.
let listCache: { at: number; list: TrainerMembersList; overview: TrainerOverview | null } | null = null
const SORTS = () => [
  { value: 'attention', label: 'Needs you first' },
  { value: 'last', label: 'Last workout' },
  { value: 'streak', label: 'Streak' },
  { value: 'name', label: 'Name' },
]
const CACHE_MS = 15000

function useWide() {
  const q = '(min-width: 1000px)'
  const get = () => {
    try {
      return !!window.matchMedia?.(q).matches
    } catch {
      return false
    }
  }
  const [wide, setWide] = useState(get)
  useEffect(() => {
    let found: MediaQueryList | null | undefined
    try {
      found = window.matchMedia?.(q)
    } catch {
      found = null
    }
    const m = found
    if (!m?.addEventListener) return
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

// This week as dots: filled for a session done, a ring for a planned day still to come.
function WeekDots({ week }: { week: WeekCount | undefined }) {
  if (!week) return null
  const total = Math.max(week.planned || 0, week.done || 0)
  if (!total) return null
  return (
    <span
      className={'tr-dots ' + stylex.props(componentStyles.trDots).className}
      aria-label={`${week.done} of ${week.planned || week.done} this week`}
    >
      {Array.from({ length: Math.min(total, 7) }, (_, i) => (
        <i key={i} className={i < week.done ? 'on' : ''} />
      ))}
    </span>
  )
}

function metaLine(s: MemberSummary | undefined, today: string) {
  if (!s || !('lastWorkout' in s))
    return s?.shares?.length ? `Shares: ${s.shares.map(categoryLabel).join(', ')}` : 'Shares nothing right now'
  const parts = [s.lastWorkout ? `Trained ${fmtDaysAgo(s.lastWorkout, today)}` : 'No workout yet']
  if (s.streak) parts.push(`${s.streak} wk streak`)
  return parts.join(' · ')
}

/** Something that opens a member: a list row, or a gym member (who has no grant row). */
type Openable = { member: Person }

function MemberRow({
  m,
  today,
  selecting,
  picked,
  onPick,
  onOpen,
  current,
  showGym,
}: {
  m: TrainerMemberRow
  today: string
  selecting: boolean
  picked: boolean
  onPick: (m: TrainerMemberRow, enter?: boolean) => void
  onOpen: (m: Openable) => void
  current: boolean
  showGym: boolean
}) {
  // The long press: its timer, or 'fired' once it chose the row.
  const hold = useRef<ReturnType<typeof setTimeout> | 'fired' | null>(null)
  const clearHold = () => {
    if (hold.current !== 'fired' && hold.current != null) clearTimeout(hold.current)
  }
  const start = () => {
    clearHold()
    hold.current = setTimeout(() => {
      hold.current = 'fired'
      onPick(m, true)
    }, 450)
  }
  const end = () => {
    clearHold()
  }
  const click = () => {
    if (hold.current === 'fired') {
      hold.current = null
      return
    }
    if (selecting) onPick(m)
    else onOpen(m)
  }
  const flags = m.summary?.flags || []
  return (
    <div className={'tr-row' + (current ? ' cur' : '') + (m.paused ? ' paused' : '')}>
      {selecting && <Check checked={picked} onChange={() => onPick(m)} label={`Select ${m.member.name}`} />}
      <button
        className="tr-row-b"
        onClick={click}
        onPointerDown={start}
        onPointerUp={end}
        onPointerLeave={end}
        onContextMenu={(e) => {
          e.preventDefault()
          onPick(m, true)
        }}
        aria-current={current ? 'true' : undefined}
      >
        <Avatar id={m.member.id} name={m.member.name} />
        <span className={'tr-row-m ' + stylex.props(styles.trRowM).className}>
          <span className={'tr-row-t ' + stylex.props(styles.trRowT).className}>{m.member.name}</span>
          <span className={'tr-row-s ' + stylex.props(styles.trRowS).className}>
            {m.paused ? 'Paused for now. Nothing is shared while it is.' : metaLine(m.summary, today)}
            {showGym ? ' · ' + (m.gym ? m.gym.name : 'Private client') : ''}
          </span>
          {!m.paused && flags.length > 0 && (
            <span className="tr-flags">
              {flags.slice(0, 2).map((f) => (
                <FlagPill key={f.kind} f={f} exNames={m.exNames} />
              ))}
              {flags.length > 2 && <span className="tr-pill more">+{flags.length - 2}</span>}
            </span>
          )}
        </span>
        {!m.paused && <WeekDots week={m.summary?.week} />}
        {!selecting && <Icon name="chevronRight" className="tr-row-c" />}
      </button>
    </div>
  )
}

function Requests({ overview, reload }: { overview: TrainerOverview | null; reload: () => void }) {
  const toast = useUI((s) => s.toast)
  const reqs = overview?.requests || []
  if (!reqs.length) return null
  const answer = (r: TrainerRequest, yes: boolean) =>
    answerRequest(r.id, yes)
      .then(() => {
        toast(yes ? `${r.member.name} is connected` : 'Turned down. They will not be told why.')
        reload()
      })
      .catch((e) => toast(trainerError(e)))
  return (
    <Section title="Want to connect" footer="Confirming lets you see what they ticked. Nothing else.">
      {reqs.map((r) => (
        <div key={r.id} className="lrow tr-req">
          <Avatar id={r.member.id} name={r.member.name} size={34} />
          <span className="lrow-m">
            <span className="lrow-t">{r.member.name}</span>
            <span className="lrow-s">
              {Object.entries(r.scopes || {})
                .filter(([, v]) => v !== 'off')
                .map(([k]) => categoryLabel(k))
                .join(', ')}
            </span>
          </span>
          <Button size="xs" variant="tinted" onClick={() => answer(r, true)}>
            Confirm
          </Button>
          <Button size="xs" variant="plain" className="dim" onClick={() => answer(r, false)}>
            Not now
          </Button>
        </div>
      ))}
    </Section>
  )
}

function MemberList({
  list,
  overview,
  reload,
  selected,
  setSelected,
  openMember,
  currentId,
  loading,
}: {
  list: TrainerMembersList | null
  overview: TrainerOverview | null
  reload: () => void
  selected: string[]
  setSelected: Dispatch<SetStateAction<string[]>>
  openMember: (m: Openable) => void
  currentId: string | undefined
  loading: boolean
}) {
  const openSheet = useUI((s) => s.openSheet)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('attention')
  const [filter, setFilter] = useState('all')
  const [selecting, setSelecting] = useState(false)
  const today = list?.today || todayISO()
  const shown = useMemo(() => sortMembers(list?.members || [], sort, query, filter), [list, sort, query, filter])
  const pick = (m: TrainerMemberRow, enter?: boolean) => {
    if (enter && !selecting) setSelecting(true)
    setSelected((s) => (s.includes(m.member.id) ? s.filter((x) => x !== m.member.id) : [...s, m.member.id]))
  }
  const stop = () => {
    setSelecting(false)
    setSelected([])
  }
  const chosen = (list?.members || []).filter((m) => selected.includes(m.member.id))
  const assign = () =>
    openSheet((close) => (
      <AssignSheet
        members={chosen}
        close={close}
        done={() => {
          stop()
          reload()
        }}
      />
    ))
  const invite = () => openSheet((close) => <InviteSheet overview={overview} close={close} />)
  const n = list?.members?.length || 0
  const mixed = new Set((list?.members || []).map((m) => m.gym?.id || '')).size > 1
  return (
    <div className="tr-list">
      <div className="hdr">
        <div>
          <h1>Trainer</h1>
          <div className="sub">{n ? `${n} people trust you with their training` : 'Nobody connected yet'}</div>
        </div>
        <div className="hdr-actions">
          {n > 0 && (
            <Button size="sm" variant="plain" onClick={selecting ? stop : () => setSelecting(true)}>
              {selecting ? 'Done' : 'Select'}
            </Button>
          )}
          <button className="iconbtn" onClick={invite} aria-label="Connect a member">
            <Icon name="qr" />
          </button>
        </div>
      </div>
      <Requests overview={overview} reload={reload} />
      {n > 0 && (
        <>
          <SearchField
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            placeholder="Search members"
            aria-label="Search members"
          />
          <div className={'tr-controls ' + stylex.props(componentStyles.trControls).className}>
            <div className="tr-chips" role="group" aria-label="Filter">
              {[
                { value: 'all', label: 'All' },
                { value: 'attention', label: 'Needs you' },
                { value: 'pr', label: 'PRs' },
                { value: 'inactive', label: 'Quiet' },
              ].map((o) => (
                <button
                  key={o.value}
                  className={'chip nocap' + (filter === o.value ? ' on' : '')}
                  aria-pressed={filter === o.value}
                  onClick={() => setFilter(o.value)}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <button
              className="iconbtn tr-sort"
              aria-label={`Sort: ${SORTS().find((o) => o.value === sort)?.label}`}
              aria-haspopup="dialog"
              onClick={() => openSelectSheet({ title: 'Sort', value: sort, options: SORTS(), onChange: setSort })}
            >
              <Icon name="chevronsUpDown" />
            </button>
          </div>
        </>
      )}
      {loading && !list && <p className="muted small tr-pad">Loading…</p>}
      {list && !n && (
        <div className={'tr-hello ' + stylex.props(componentStyles.trHello).className}>
          <Icon name="qr" />
          <p>Make a code, they scan it, they choose what you see. That is the whole handshake.</p>
          <Button variant="primary" onClick={invite}>
            Connect a member
          </Button>
        </div>
      )}
      {n > 0 && !shown.length && <p className="tr-empty">Nobody here with that. Try another filter.</p>}
      <div className={'tr-rows ' + stylex.props(styles.trRows).className}>
        {shown.map((m) => (
          <MemberRow
            key={m.grantId}
            m={m}
            today={today}
            selecting={selecting}
            picked={selected.includes(m.member.id)}
            showGym={mixed}
            onPick={pick}
            onOpen={openMember}
            current={currentId === m.member.id}
          />
        ))}
      </div>
      {selecting && (
        <div className="tr-bulk" role="toolbar" aria-label="Selected members">
          <span>{`${chosen.length} selected`}</span>
          <Button variant="primary" size="sm" icon="dumbbell" disabled={!chosen.length} onClick={assign}>
            Assign a routine
          </Button>
        </div>
      )}
    </div>
  )
}

// The gym lead's view: the gym's trainers and every member who joined, with what each lets the lead see.
function GymView({ gymId, openMember }: { gymId: string; openMember: (m: Openable) => void }) {
  const toast = useUI((s) => s.toast)
  const openSheet = useUI((s) => s.openSheet)
  const [g, setG] = useState<GymOverview | null>(null)
  const [who, setWho] = useState('')
  const [trainer, setTrainer] = useState('all')
  const [add, setAdd] = useState('')
  const load = () =>
    getGym(gymId)
      .then((r) => setG(readGym(r)))
      .catch((e) => toast(trainerError(e)))
  useEffect(() => {
    setG(null)
    void load()
  }, [gymId])
  if (!g) return <p className="muted small tr-pad">Loading…</p>
  const today = g.today || todayISO()
  const members = g.members.filter(
    (m) =>
      (trainer === 'all' || (trainer === 'none' ? !m.trainers.length : m.trainers.some((x) => x.id === trainer))) &&
      (!who.trim() || m.member.name.toLowerCase().includes(who.trim().toLowerCase())),
  )
  const addTrainer = () =>
    setGymTrainer(gymId, add.trim(), true)
      .then((r) => {
        const added = r.trainer
        toast(`${added && typeof added === 'object' && 'name' in added ? String(added.name) : ''} trains here now`)
        setAdd('')
        void load()
      })
      .catch((e) => toast(trainerError(e)))
  const remove = (tr: Person) =>
    confirmSheet({
      title: `Take ${tr.name} off ${g.gym.name}?`,
      message: 'Their members here pause at once and get 30 days to keep training with them privately.',
      confirmText: 'Remove',
      danger: true,
      onConfirm: () =>
        setGymTrainer(gymId, tr.id, false)
          .then(() => {
            toast('Done')
            void load()
          })
          .catch((e) => toast(trainerError(e))),
    })
  return (
    <div className="tr-list">
      <div className="hdr">
        <div>
          <h1>{g.gym.name}</h1>
          <div className="sub">{`Members: ${g.members.length} · Trainers: ${g.trainers.length}`}</div>
        </div>
        <div className="hdr-actions">
          <button
            className="iconbtn"
            onClick={() => openSheet((close) => <GymCodeSheet gym={g.gym} close={close} />)}
            aria-label="Gym join code"
          >
            <Icon name="qr" />
          </button>
        </div>
      </div>
      <Section
        title="Trainers"
        footer="Add a trainer by the account id from their Settings. Members still decide what each trainer sees."
      >
        {g.trainers.map((tr) => (
          <Row
            key={tr.id}
            icon="personCircle"
            iconTint="var(--acc)"
            title={tr.name}
            subtitle={`Members: ${tr.members}`}
          >
            <Button size="xs" variant="plain" className="tr-danger" onClick={() => remove(tr)}>
              Remove
            </Button>
          </Row>
        ))}
        <div className={'tr-add ' + stylex.props(componentStyles.trAdd).className}>
          <TextField
            value={add}
            onChange={(e) => setAdd(e.target.value)}
            placeholder="Account id"
            aria-label="Account id"
            autoCapitalize="off"
            spellCheck={false}
          />
          <Button size="sm" variant="tinted" disabled={!add.trim()} onClick={addTrainer}>
            Add
          </Button>
        </div>
      </Section>
      <SearchField
        value={who}
        onChange={(e) => setWho(e.target.value)}
        onClear={() => setWho('')}
        placeholder="Search members"
        aria-label="Search members"
      />
      {g.trainers.length > 0 && (
        <div className="tr-chips" role="group" aria-label="Filter by trainer">
          {[{ id: 'all', name: 'All' }, ...g.trainers, { id: 'none', name: 'No trainer' }].map((x) => (
            <button
              key={x.id}
              className={'chip nocap' + (trainer === x.id ? ' on' : '')}
              aria-pressed={trainer === x.id}
              onClick={() => setTrainer(x.id)}
            >
              {x.name}
            </button>
          ))}
        </div>
      )}
      <div className={'tr-rows ' + stylex.props(styles.trRows).className}>
        {members.map((m) => (
          <div key={m.member.id} className="tr-row">
            <button className="tr-row-b" disabled={!m.sharesWithLead} onClick={() => openMember({ member: m.member })}>
              <Avatar id={m.member.id} name={m.member.name} />
              <span className={'tr-row-m ' + stylex.props(styles.trRowM).className}>
                <span className={'tr-row-t ' + stylex.props(styles.trRowT).className}>{m.member.name}</span>
                <span className={'tr-row-s ' + stylex.props(styles.trRowS).className}>
                  {[
                    m.trainers.map((x) => x.name).join(', ') || 'No trainer',
                    m.sharesWithLead ? metaLine(m.summary, today) : 'Shares nothing with you',
                  ].join(' · ')}
                </span>
                {(m.summary?.flags || []).length > 0 && (
                  <span className="tr-flags">
                    {(m.summary?.flags || []).map((f) => (
                      <FlagPill key={f.kind} f={f} />
                    ))}
                  </span>
                )}
              </span>
              {m.sharesWithLead && <Icon name="chevronRight" className="tr-row-c" />}
            </button>
          </div>
        ))}
        {!members.length && (
          <p className="tr-empty">
            {g.members.length
              ? 'Nobody here with that. Try another filter.'
              : 'Nobody joined yet. The join code is up top.'}
          </p>
        )}
      </div>
    </div>
  )
}

// The exercises a member did lately, newest first: the quick picks when logging a workout for them.
const recentIds = (d: MemberDetail) => [...new Set((d.workouts?.list || []).flatMap((w) => w.entries.map((e) => String(e.id))))]

function Detail({ id, onBack, reloadList }: { id: string; onBack?: () => void; reloadList: () => void }) {
  const toast = useUI((s) => s.toast)
  const openSheet = useUI((s) => s.openSheet)
  const nav = useNavigate()
  const [d, setD] = useState<MemberDetail | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const load = () =>
    getMember(id)
      .then((r) => {
        setD(readMember(r))
        setErr(null)
      })
      .catch((e) => setErr(trainerError(e)))
  useEffect(() => {
    setD(null)
    setErr(null)
    void load()
  }, [id])
  if (err)
    return (
      <div className="tr-detail">
        <p className="tr-empty" role="alert">
          {err}
        </p>
        {onBack && <Button onClick={onBack}>Back</Button>}
      </div>
    )
  if (!d)
    return (
      <div className="tr-detail">
        <p className="muted small tr-pad">Loading…</p>
      </div>
    )
  const member = d.member
  if (!member) return null
  const mine = (d.grants || []).find((g) => g.kind === 'trainer')
  const levels = d.levels || {}
  const asMember = { member, levels }
  const writable = (c: string) => levels[c] === 'suggest' || levels[c] === 'apply'
  const older = () => {
    setMore(true)
    getMember(id, d.workouts?.next ?? undefined)
      .then((raw) => {
        const r = readMember(raw)
        setD((x) =>
          x
            ? {
                ...x,
                workouts: {
                  list: [...(x.workouts?.list || []), ...(r.workouts?.list || [])],
                  next: r.workouts?.next ?? null,
                },
              }
            : x,
        )
      })
      .catch((e) => toast(trainerError(e)))
      .finally(() => setMore(false))
  }
  const removeRoutine = (r: ProjectedRoutine) =>
    confirmSheet({
      title: `Remove ${r.name}?`,
      message:
        levels.plans === 'apply'
          ? `${member.name} can undo it from their side.`
          : `${member.name} gets it as a suggestion.`,
      confirmText: 'Remove',
      danger: true,
      onConfirm: () =>
        sendOps(member.id, [{ op: 'routine.remove', id: r.id }])
          .then((x) => {
            toast(readOps(x).applied ? 'Removed' : `Sent. ${member.name} decides.`)
            void load()
          })
          .catch((e) => toast(trainerError(e))),
    })
  const disconnect = () =>
    confirmSheet({
      title: `Disconnect ${member.name}?`,
      message: 'You stop seeing anything at once. What you assigned stays theirs.',
      confirmText: 'Disconnect',
      danger: true,
      onConfirm: () =>
        dropMember(mine?.id ?? '')
          .then(() => {
            toast('Disconnected')
            reloadList()
            nav('/trainer', { replace: true })
          })
          .catch((e) => toast(trainerError(e))),
    })
  return (
    <TrainerMember
      d={d}
      onBack={onBack}
      more={more}
      onMore={older}
      onComment={
        levels.workouts !== 'off' && mine
          ? (w: ProjectedWorkout) => openSheet((close) => <CommentSheet member={member} workout={w} close={close} done={load} />)
          : null
      }
      onAssign={
        writable('plans') && mine
          ? () => openSheet((close) => <AssignSheet members={[asMember]} close={close} done={load} />)
          : null
      }
      onWeigh={
        writable('bodyweight') && mine
          ? () =>
              openSheet((close) => (
                <WeighSheet member={member} unit={d.unit} level={levels.bodyweight} close={close} done={load} />
              ))
          : null
      }
      onEdit={
        writable('workouts') && mine
          ? (w: ProjectedWorkout) =>
              openSheet((close) => (
                <WorkoutEditSheet
                  member={member}
                  workout={w}
                  customEx={d.customEx}
                  unit={d.unit}
                  level={levels.workouts}
                  close={close}
                  done={load}
                />
              ))
          : null
      }
      onLog={
        writable('workouts') && mine
          ? () =>
              openSheet((close) => (
                <WorkoutAddSheet
                  member={member}
                  recent={recentIds(d)}
                  customEx={d.customEx}
                  unit={d.unit}
                  level={levels.workouts}
                  close={close}
                  done={load}
                />
              ))
          : null
      }
      onMeasure={
        writable('measurements') && mine
          ? () =>
              openSheet((close) => (
                <MeasureSheet member={member} level={levels.measurements} close={close} done={load} />
              ))
          : null
      }
      onRemoveRoutine={writable('plans') && mine ? removeRoutine : null}
      onDisconnect={mine ? disconnect : null}
    />
  )
}

export default function TrainerPage() {
  const config = useStore((s) => s.config)
  if (!config) return <p className="muted small tr-pad">Loading…</p>
  if (!showsDashboard(config)) return <Navigate to="/home" replace />
  return <Dashboard config={config} />
}

function Dashboard({ config }: { config: GetConfig200 }) {
  const roles = trainerRoles(config)
  const toast = useUI((s) => s.toast)
  const nav = useNavigate()
  const loc = useLocation()
  const { id } = useParams()
  const wide = useWide()
  const gymParam = new URLSearchParams(loc.search).get('gym')
  const [list, setList] = useState<TrainerMembersList | null>(() => (listCache && Date.now() - listCache.at < CACHE_MS ? listCache.list : null))
  const [overview, setOverview] = useState<TrainerOverview | null>(() => listCache?.overview || null)
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const load = () => {
    setLoading(true)
    Promise.all([
      roles.trainer ? getMembers().then(readMembers) : Promise.resolve<TrainerMembersList>({ members: [], leads: [] }),
      roles.trainer ? getOverview().then(readOverview, () => null) : Promise.resolve(null),
    ])
      .then(([l, o]) => {
        setList(l)
        setOverview(o)
        listCache = { at: Date.now(), list: l, overview: o }
      })
      .catch((e) => toast(trainerError(e)))
      .finally(() => setLoading(false))
  }
  useEffect(() => {
    if (!list) load()
  }, [])
  // The gyms this person leads come with the list; a lead without trainer role gets them from config.
  const leads = list?.leads || []
  const [leadGyms, setLeadGyms] = useState<GymRef[]>([])
  useEffect(() => {
    if (roles.trainer || !roles.lead) return
    getMembers()
      .then((l) => setLeadGyms(readMembers(l).leads || []))
      .catch(() => {})
  }, [roles.trainer, roles.lead])
  const gyms = leads.length ? leads : leadGyms
  const view = gymParam || (!roles.trainer && gyms[0]?.id) || 'mine'
  const back = () => nav(gymParam ? `/trainer?gym=${gymParam}` : '/trainer')
  const open = (m: Openable) => nav(`/trainer/m/${encodeURIComponent(m.member.id)}${gymParam ? `?gym=${gymParam}` : ''}`)
  const switchOpts = (roles.trainer ? 1 : 0) + gyms.length
  const switcher = switchOpts > 1 && (
    <Segmented
      className={'tr-switch ' + stylex.props(styles.trSwitch).className}
      value={view}
      onChange={(v) => nav(v === 'mine' ? '/trainer' : `/trainer?gym=${v}`, { replace: true })}
      options={[
        ...(roles.trainer ? [{ value: 'mine', label: 'My members' }] : []),
        ...gyms.map((g) => ({ value: g.id, label: g.name })),
      ]}
    />
  )
  const left =
    view === 'mine' ? (
      <MemberList
        list={list}
        overview={overview}
        reload={load}
        selected={selected}
        setSelected={setSelected}
        openMember={open}
        currentId={id}
        loading={loading}
      />
    ) : (
      <GymView gymId={view} openMember={open} />
    )
  if (id && !wide)
    return (
      <div className="tr-dash">
        <Detail id={id} onBack={back} reloadList={load} />
      </div>
    )
  return (
    <div className={'tr-dash' + (wide ? ' wide' : '')}>
      <div className="tr-col-l">
        {switcher}
        {left}
      </div>
      {wide && (
        <div className="tr-col-r">
          {id ? (
            <Detail id={id} reloadList={load} />
          ) : (
            <div className={'tr-placeholder ' + stylex.props(componentStyles.trPlaceholder).className}>
              <Icon name="personCircle" />
              <p>Pick someone on the left. You see what they chose to share, and nothing else.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
