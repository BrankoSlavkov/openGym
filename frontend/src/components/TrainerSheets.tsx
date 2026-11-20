// The trainer dashboard's sheets: inviting a member (a code and its link), assigning a routine to one or many,
// a comment on a workout, a weigh-in, a check-in, a workout logged or corrected. Each one says
// before sending what will happen per member.
import { componentStyles } from './TrainerSheets.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './TrainerSheets.styles.ts'
import { useEffect, useState } from 'react'
import {
  readAssign,
  readCode,
  readOps,
  type AssignResult,
  type CodeMade,
  type GymRef,
  type Levels,
  type OpsResult,
  type Person,
  type ProjectedSet,
  type ProjectedSide,
  type ProjectedWorkout,
  type TrainerOverview,
} from './trainer-types.ts'
import type { CustomExerciseName } from '../lib/trainer-api.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtDate, todayISO, weekOrder, weekStartOf } from '../lib/format.ts'
import {
  assignRoutine,
  assignOutcome,
  assignResult,
  commentOn,
  makeCode,
  makeGymCode,
  sendOps,
  trainerError,
  weekdayName,
  exName,
} from '../lib/trainer-api.ts'
import { MEASUREMENT_FIELDS } from '../lib/measurements.ts'
import { CATALOGUE, searchExercises } from '../lib/exercises.ts'
import { Section, Row, SelectRow, Button, TextArea, TextField, NumberField, SearchField } from './ui.tsx'
import DateField from './DateField.tsx'
import Icon from './Icon.tsx'

async function copyText(s: string, toast: (msg: string) => void) {
  try {
    await navigator.clipboard.writeText(s)
    toast('Copied')
  } catch {
    toast(s)
  }
}

/** A code, shown once and big, with copy and share. */
function CodeCard({ code, link, expires, uses }: { code: string; link: string; expires: number; uses: number }) {
  const toast = useUI((s) => s.toast)
  const share = () =>
    typeof navigator.share === 'function' ? navigator.share({ text: link }).catch(() => {}) : copyText(link, toast)
  return (
    <div className={'tr-code ' + stylex.props(styles.trCode).className}>
      <div className={'tr-code-v ' + stylex.props(styles.trCodeV).className} aria-live="polite">
        {code}
      </div>
      <div className="tr-tile-s">
        {`Valid until ${fmtDate(new Date(expires).toISOString().slice(0, 10))}`}
        {uses ? ' · ' + `${uses} uses` : ''}
      </div>
      <div className="tr-code-a">
        <Button size="sm" variant="tinted" icon="copy" onClick={() => copyText(code, toast)}>
          Copy code
        </Button>
        <Button size="sm" variant="tinted" icon="share" onClick={share}>
          Share link
        </Button>
      </div>
    </div>
  )
}

/** "Connect a member": private or for one of the trainer's gyms, one person or a whole class. */
export function InviteSheet({ overview, close }: { overview: TrainerOverview | null; close: () => void }) {
  const toast = useUI((s) => s.toast)
  const gyms = overview?.gyms || []
  const where = [
    ...gyms.filter((g) => !g.disabled).map((g) => ({ value: g.id, label: g.name })),
    ...(overview?.canInviteFree ? [{ value: '', label: 'Private client' }] : []),
  ]
  const [gym, setGym] = useState(where[0]?.value ?? '')
  const [uses, setUses] = useState(1)
  const [made, setMade] = useState<CodeMade | null>(null)
  const [busy, setBusy] = useState(false)
  const go = () => {
    setBusy(true)
    makeCode({ gymId: gym || undefined, maxUses: uses, days: 7 })
      .then((r) => setMade(readCode(r)))
      .catch((e) => toast(trainerError(e)))
      .finally(() => setBusy(false))
  }
  if (!where.length)
    return (
      <>
        <h3>Connect a member</h3>
        <p className="intg-lead">You are not a trainer anywhere yet. An admin or gym lead can change that.</p>
        <Button onClick={close}>Close</Button>
      </>
    )
  return (
    <>
      <h3>Connect a member</h3>
      {!made ? (
        <>
          <p className="intg-lead">
            {
              'They open the link or type the code in Trainer & gym, pick what to share, and you confirm. Nothing moves before that.'
            }
          </p>
          <Section>
            {where.length > 1 && (
              <SelectRow
                icon="mapPin"
                iconTint="var(--green)"
                title="For"
                value={gym}
                options={where}
                onChange={setGym}
              />
            )}
            <Row icon="person" iconTint="var(--blue)" title="How many people">
              <NumberField
                className="tr-num"
                value={uses}
                decimal={false}
                onChange={(v) => setUses(Math.max(1, Math.min(200, Math.round(+v || 1))))}
                aria-label="How many people"
              />
            </Row>
          </Section>
          <p className="sect-f" style={{ marginTop: -6 }}>
            One code for a whole class works too. It runs out after 7 days.
          </p>
          <Button variant="primary" icon="qr" disabled={busy} onClick={go}>
            Make a code
          </Button>
        </>
      ) : (
        <>
          <CodeCard
            code={made.code}
            link={made.link}
            expires={made.expires}
            uses={made.maxUses > 1 ? made.maxUses : 0}
          />
          <p className="intg-lead">This is the only time the code is shown. Make a new one any time.</p>
          <Button onClick={close}>Done</Button>
        </>
      )}
    </>
  )
}

/** The gym's join code (gym leads): members join the gym, no trainer involved. */
export function GymCodeSheet({ gym, close }: { gym: GymRef; close: () => void }) {
  const toast = useUI((s) => s.toast)
  const [made, setMade] = useState<CodeMade | null>(null)
  useEffect(() => {
    makeGymCode(gym.id)
      .then((r) => setMade(readCode(r)))
      .catch((e) => {
        toast(trainerError(e))
        close()
      })
  }, [])
  return (
    <>
      <h3>{`Join ${gym.name}`}</h3>
      <p className="intg-lead">Put it on the front desk. Whoever enters it joins the gym and chooses what you see.</p>
      {made ? (
        <CodeCard code={made.code} link={made.link} expires={made.expires} uses={made.maxUses} />
      ) : (
        <p className="muted small">Loading…</p>
      )}
      <Button onClick={close}>Done</Button>
    </>
  )
}

/** Assign one of my routines to `members` ({ member, levels }[]), optionally onto a weekday. */
/** A member an assignment goes to, with what they let this trainer do. */
export interface AssignTarget {
  member: Person
  levels: Levels
}

export function AssignSheet({
  members,
  close,
  done,
}: {
  members: AssignTarget[]
  close: () => void
  done?: (r: AssignResult) => void
}) {
  const toast = useUI((s) => s.toast)
  const S = useStore((s) => s.S)
  const routines = (S.routines || []).filter((r) => r && r.ex?.length)
  const [rid, setRid] = useState<string | null>(routines[0]?.id ?? null)
  const [day, setDay] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const order = weekOrder(weekStartOf(S))
  const plan = members.map((m) => ({ ...m, outcome: assignOutcome(m.levels) }))
  const n = plan.filter((p) => p.outcome !== 'skipped').length
  const go = () => {
    setBusy(true)
    assignRoutine({
      memberIds: members.map((m) => m.member.id),
      routineId: rid ?? undefined,
      day: day === '' ? undefined : +day,
      message: msg.trim() || undefined,
    })
      .then((raw) => {
        const r = readAssign(raw)
        toast(assignResult(r))
        close()
        done?.(r)
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  if (!routines.length)
    return (
      <>
        <h3>Assign a routine</h3>
        <p className="intg-lead">
          Build the routine in your own Plan tab first. It goes out as a copy, yours stays yours.
        </p>
        <Button onClick={close}>Close</Button>
      </>
    )
  return (
    <>
      <h3>Assign a routine</h3>
      <Section>
        <SelectRow
          icon="dumbbell"
          iconTint="var(--acc)"
          title="Routine"
          value={rid}
          options={routines.map((r): { value: string | null; label: string } => ({ value: r.id, label: r.name }))}
          onChange={setRid}
        />
        <SelectRow
          icon="calendar"
          iconTint="var(--orange)"
          title="On their week"
          value={day}
          options={[
            { value: '', label: 'Not on a day' },
            ...order.map((d) => ({ value: String(d), label: `Every ${weekdayName(d)}` })),
          ]}
          onChange={setDay}
        />
      </Section>
      <div className="intg-field" style={{ margin: '0 0 14px' }}>
        <label className="intg-label" htmlFor="tr-msg">
          A word with it (optional)
        </label>
        <TextArea
          id="tr-msg"
          rows={2}
          maxLength={300}
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          placeholder="Focus on form, the weight can wait."
        />
      </div>
      <Section title="Who gets it" footer="They decide how far you may go. Suggestions wait for their yes.">
        {plan.map((p) => (
          <Row
            key={p.member.id}
            title={p.member.name}
            value={
              {
                applied: 'Added directly',
                suggested: 'As a suggestion',
                skipped: 'Skipped, plans not shared',
              }[p.outcome]
            }
            icon={p.outcome === 'applied' ? 'checkCircle' : p.outcome === 'suggested' ? 'lightbulb' : 'xmark'}
            iconTint={
              p.outcome === 'applied' ? 'var(--green)' : p.outcome === 'suggested' ? 'var(--orange)' : 'var(--grey)'
            }
          />
        ))}
      </Section>
      <Button variant="primary" disabled={busy || !n || rid == null} onClick={go}>
        {n ? `Send to ${n}` : 'Nobody can take it'}
      </Button>
      <div style={{ height: 8 }} />
      <Button onClick={close}>Cancel</Button>
    </>
  )
}

/** A comment on one workout. It goes to their inbox, never into their data. */
interface MemberSheetProps {
  member: Person
  close: () => void
  done?: () => void
}

export function CommentSheet({ member, workout, close, done }: MemberSheetProps & { workout: ProjectedWorkout }) {
  const toast = useUI((s) => s.toast)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const go = () => {
    setBusy(true)
    commentOn(member.id, workout.id, text.trim())
      .then(() => {
        toast(`Sent to ${member.name}`)
        close()
        done?.()
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  return (
    <>
      <h3>{`Comment on ${workout.name || 'Workout'}`}</h3>
      <p className="intg-lead">
        {fmtDate(workout.d)}. {`${member.name} reads it in their inbox.`}
      </p>
      <TextArea
        rows={4}
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Clean reps! Add 2.5 next time."
        aria-label="Comment"
        autoFocus
      />
      <div style={{ height: 12 }} />
      <Button variant="primary" disabled={busy || !text.trim()} onClick={go}>
        Send
      </Button>
    </>
  )
}

/** A weigh-in on the studio scale: written directly, or sent as a suggestion. */
export function WeighSheet({ member, unit, level, close, done }: MemberSheetProps & { unit?: string; level?: string }) {
  const toast = useUI((s) => s.toast)
  const [w, setW] = useState<number | string | null>('')
  const [busy, setBusy] = useState(false)
  const go = () => {
    setBusy(true)
    sendOps(member.id, [{ op: 'bodyweight.put', d: todayISO(), w: Number(w) }])
      .then((raw) => {
        const r = readOps(raw)
        toast(r.applied ? `Saved to ${member.name}’s log` : `Sent. ${member.name} decides.`)
        close()
        done?.()
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  return (
    <>
      <h3>{level === 'apply' ? 'Log a weigh-in' : 'Suggest a weigh-in'}</h3>
      <p className="intg-lead">
        {`Today, in ${unit}.`}{' '}
        {level === 'apply'
          ? 'It lands in their log with your name on it, and they can undo it.'
          : 'It waits for their yes.'}
      </p>
      <div className={'tr-weigh ' + stylex.props(componentStyles.trWeigh).className}>
        <NumberField value={w} onChange={setW} nullable aria-label="Weight" autoFocus />
        <span>{unit}</span>
      </div>
      <Button variant="primary" icon="scale" disabled={busy || !(Number(w) > 0)} onClick={go}>
        Save
      </Button>
    </>
  )
}

// What a change does once sent, the same words on every sheet below.
const sentToast = (r: OpsResult, member: Person) => (r.applied ? `Saved to ${member.name}’s log` : `Sent. ${member.name} decides.`)
const landsLine = (level: string | undefined) =>
  level === 'apply' ? 'It lands in their log with your name on it, and they can undo it.' : 'It waits for their yes.'
const isWarm = (s: ProjectedSet | null | undefined) => s?.phase === 'warmup' || (s?.phase == null && s?.warmup === true)

/** A typo fixed in a logged workout: the name, and the weight or reps of the sets it has. */
interface LogSheetProps extends MemberSheetProps {
  customEx?: CustomExerciseName[]
  unit?: string
  level?: string
}

type Field = 'w' | 'r'
type FieldValue = number | string | null
type SetChange = { e: number; s: number; ex: string | number; side?: 'L' | 'R'; w?: number; r?: number }

export function WorkoutEditSheet({
  member,
  workout,
  customEx,
  unit,
  level,
  close,
  done,
}: LogSheetProps & { workout: ProjectedWorkout }) {
  const toast = useUI((s) => s.toast)
  const [name, setName] = useState(workout.name || '')
  const [vals, setVals] = useState<Record<string, Partial<Record<Field, FieldValue>>>>({})
  const [busy, setBusy] = useState(false)
  const key = (e: number, s: number, side?: 'L' | 'R' | null) => `${e}.${s}.${side || ''}`
  const val = (k: string, f: Field, was: unknown) => {
    const v = vals[k]?.[f]
    return v !== undefined ? v : was
  }
  const put = (k: string, f: Field, v: FieldValue) => setVals((x) => ({ ...x, [k]: { ...x[k], [f]: v } }))
  const changes: SetChange[] = []
  const SIDES: ('L' | 'R')[] = ['L', 'R']
  workout.entries.forEach((e, ei) =>
    e.sets.forEach((st, si) => {
      for (const side of st.sides ? SIDES : [null]) {
        const was: ProjectedSide = side ? st.sides?.[side] || {} : st,
          k = key(ei, si, side),
          c: Partial<Record<Field, number>> = {}
        for (const f of ['w', 'r'] as const) {
          const v = vals[k]?.[f]
          if (v !== undefined && v !== null && v !== '' && +v !== Number(was[f] ?? 0)) c[f] = +v
        }
        if (Object.keys(c).length) changes.push({ e: ei, s: si, ex: e.id, ...(side ? { side } : {}), ...c })
      }
    }),
  )
  const renamed = name.trim() && name.trim() !== (workout.name || '') ? name.trim() : null
  const go = () => {
    setBusy(true)
    sendOps(member.id, [{ op: 'workout.edit', id: workout.id, ...(renamed ? { name: renamed } : {}), sets: changes }])
      .then((r) => {
        toast(sentToast(readOps(r), member))
        close()
        done?.()
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  const asField = (v: unknown): FieldValue => (typeof v === 'number' || typeof v === 'string' ? v : null)
  const row = (k: string, was: ProjectedSide, label: string) => (
    <div key={k} className="tr-set">
      <span className={'tr-set-l ' + stylex.props(styles.trSetL).className}>{label}</span>
      <NumberField
        value={asField(val(k, 'w', was.w ?? 0))}
        onChange={(v) => put(k, 'w', v)}
        nullable
        className="tr-num"
        aria-label={`${label}: weight`}
      />
      <span className="muted">{unit} ×</span>
      <NumberField
        value={asField(val(k, 'r', was.r ?? 0))}
        onChange={(v) => put(k, 'r', v)}
        decimal={false}
        nullable
        className="tr-num"
        aria-label={`${label}: reps`}
      />
    </div>
  )
  return (
    <>
      <h3>{level === 'apply' ? 'Correct this workout' : 'Suggest a correction'}</h3>
      <p className="intg-lead">
        {fmtDate(workout.d)}. Fix a typo in what they logged. Nothing gets added or removed. {landsLine(level)}
      </p>
      <TextField value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Name" />
      {workout.entries.map((e, ei) => (
        <div key={ei} className="tr-card tr-edit-ex">
          <div className="tr-card-t">{exName(e.id, customEx)}</div>
          {e.sets.map((st, si) => {
            const n = isWarm(st) ? 'Warm-up' : `Set ${si + 1}`
            const sides = st.sides
            return sides
              ? SIDES.map((side) =>
                  row(key(ei, si, side), sides[side] || {}, `${n} ${side === 'L' ? 'Left' : 'Right'}`),
                )
              : row(key(ei, si), st, n)
          })}
        </div>
      ))}
      <div style={{ height: 12 }} />
      <Button variant="primary" icon="pencil" disabled={busy || (!changes.length && !renamed)} onClick={go}>
        {level === 'apply' ? 'Save' : 'Send'}
      </Button>
    </>
  )
}

/** A workout the member did with the trainer, logged for them: a date, a name, exercises and sets. */
type DraftSet = { w: FieldValue; r: FieldValue }
type DraftEntry = { id: string; sets: DraftSet[] }

export function WorkoutAddSheet({
  member,
  recent = [],
  customEx,
  unit,
  level,
  close,
  done,
}: LogSheetProps & { recent?: string[] }) {
  const toast = useUI((s) => s.toast)
  const [d, setD] = useState(todayISO())
  const [name, setName] = useState('')
  const [q, setQ] = useState('')
  const [list, setList] = useState<DraftEntry[]>([])
  const [busy, setBusy] = useState(false)
  const hits = q.trim() ? searchExercises(CATALOGUE, q).slice(0, 6) : []
  const add = (id: string) => {
    setList((l) => [
      ...l,
      {
        id,
        sets: [
          { w: '', r: '' },
          { w: '', r: '' },
          { w: '', r: '' },
        ],
      },
    ])
    setQ('')
  }
  const setOf = (i: number, j: number, f: Field, v: FieldValue) =>
    setList((l) =>
      l.map((x, k) => (k !== i ? x : { ...x, sets: x.sets.map((s, m) => (m === j ? { ...s, [f]: v } : s)) })),
    )
  const entries = list
    .map((x) => ({
      id: x.id,
      sets: x.sets.filter((s) => Number(s.r) > 0).map((s) => ({ w: Number(s.w) || 0, r: Number(s.r) })),
    }))
    .filter((x) => x.sets.length)
  const go = () => {
    setBusy(true)
    sendOps(member.id, [{ op: 'workout.add', workout: { d, name: name.trim() || 'Workout', entries } }])
      .then((r) => {
        toast(sentToast(readOps(r), member))
        close()
        done?.()
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  const quick = recent.filter((id) => !list.some((x) => x.id === id)).slice(0, 8)
  return (
    <>
      <h3>{level === 'apply' ? 'Log a workout' : 'Suggest a workout'}</h3>
      <p className="intg-lead">For a session you ran together. {landsLine(level)}</p>
      <DateField value={d} max={todayISO()} onChange={setD} label="Date" />
      <div style={{ height: 8 }} />
      <TextField
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={80}
        placeholder="Workout"
        aria-label="Name"
      />
      {list.map((x, i) => (
        <div key={i} className="tr-card tr-edit-ex">
          <div className="tr-card-t tr-edit-h">
            <span>{exName(x.id, customEx)}</span>
            <button
              className="tr-x"
              onClick={() => setList((l) => l.filter((_, k) => k !== i))}
              aria-label={`Remove ${exName(x.id, customEx)}`}
            >
              <Icon name="xmark" />
            </button>
          </div>
          {x.sets.map((s, j) => (
            <div key={j} className="tr-set">
              <span className={'tr-set-l ' + stylex.props(styles.trSetL).className}>{`Set ${j + 1}`}</span>
              <NumberField
                value={s.w}
                onChange={(v) => setOf(i, j, 'w', v)}
                nullable
                className="tr-num"
                aria-label={`${`Set ${j + 1}`}: weight`}
              />
              <span className="muted">{unit} ×</span>
              <NumberField
                value={s.r}
                onChange={(v) => setOf(i, j, 'r', v)}
                decimal={false}
                nullable
                className="tr-num"
                aria-label={`${`Set ${j + 1}`}: reps`}
              />
            </div>
          ))}
          {x.sets.length < 30 && (
            <Button
              size="xs"
              variant="plain"
              icon="plus"
              onClick={() =>
                setList((l) =>
                  l.map((y, k) => {
                    const lastSet = y.sets[y.sets.length - 1]
                    return k === i && lastSet ? { ...y, sets: [...y.sets, { ...lastSet }] } : y
                  }),
                )
              }
            >
              Add set
            </Button>
          )}
        </div>
      ))}
      {list.length < 40 && (
        <>
          <div style={{ height: 10 }} />
          <SearchField
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onClear={() => setQ('')}
            placeholder="Add an exercise"
            aria-label="Add an exercise"
          />
          {(hits.length ? hits.map((e) => e.id) : quick).length > 0 && (
            <div className={'tr-pick ' + stylex.props(styles.trPick).className}>
              {(hits.length ? hits.map((e) => e.id) : quick).map((id) => (
                <button
                  key={id}
                  className={'tr-pick-i ' + stylex.props(componentStyles.trPickI).className}
                  onClick={() => add(id)}
                >
                  <Icon name="plus" />
                  {exName(id, customEx)}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <div style={{ height: 12 }} />
      <Button variant="primary" icon="check" disabled={busy || !entries.length} onClick={go}>
        {level === 'apply' ? 'Save' : 'Send'}
      </Button>
    </>
  )
}

/** A body check-in with the tape measure, in cm (body fat in %). */
export function MeasureSheet({ member, level, close, done }: MemberSheetProps & { level?: string }) {
  const toast = useUI((s) => s.toast)
  const [d, setD] = useState(todayISO())
  const [vals, setVals] = useState<Record<string, FieldValue>>({})
  const [busy, setBusy] = useState(false)
  const [all, setAll] = useState(false)
  const values = Object.fromEntries(
    Object.entries(vals)
      .filter(([, v]) => v !== '' && v != null && +v > 0)
      .map(([k, v]) => [k, Number(v)]),
  )
  const go = () => {
    setBusy(true)
    sendOps(member.id, [{ op: 'measurement.put', d, values }])
      .then((r) => {
        toast(sentToast(readOps(r), member))
        close()
        done?.()
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  // Blood pressure stays the member's own: a trainer check-in is the tape and the body fat (api/trainers/ops.js).
  const fields = MEASUREMENT_FIELDS.filter((f) => !f.pair && (all || !f.optional))
  return (
    <>
      <h3>{level === 'apply' ? 'Log a check-in' : 'Suggest a check-in'}</h3>
      <p className="intg-lead">Fill in what you measured, leave the rest. {landsLine(level)}</p>
      <DateField value={d} max={todayISO()} onChange={setD} label="Date" />
      <div className="tr-card tr-edit-ex">
        {fields.map((f) => (
          <div key={f.key} className="tr-set">
            <span className={'tr-set-l ' + stylex.props(styles.trSetL).className}>{f.label}</span>
            <NumberField
              value={vals[f.key] ?? ''}
              onChange={(v) => setVals((x) => ({ ...x, [f.key]: v }))}
              nullable
              className="tr-num"
              aria-label={f.label}
            />
            <span className="muted">{f.kind === 'percent' ? '%' : 'cm'}</span>
          </div>
        ))}
        {!all && (
          <Button size="xs" variant="plain" onClick={() => setAll(true)}>
            More measurements
          </Button>
        )}
      </div>
      <div style={{ height: 12 }} />
      <Button variant="primary" icon="check" disabled={busy || !Object.keys(values).length} onClick={go}>
        {level === 'apply' ? 'Save' : 'Send'}
      </Button>
    </>
  )
}
