// Plan → Programmes (#159): the list, a programme's weeks, and the running one's controls. The
// model is lib/programmes.js; this screen only ever writes through it.
import * as stylex from '@stylexjs/stylex'
import { styles } from './Programmes.styles.ts'
import { useState } from 'react'
import { PROGRAMME_GOAL_MAX, cleanProgrammeGoal } from '../../../packages/shared/src/coach/programme-goal.ts'
import { useNavigate, useParams } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { DAYS, exerciseNameText, fmtNum, todayISO, weekOrder, weekStartOf } from '../lib/format.ts'
import { confirmSheet, exportProgrammeFile } from '../sheets.tsx'
import Icon from '../components/Icon.tsx'
import EmptyState from '../components/EmptyState.tsx'
import { Button, NumberField, Row, Section, Stepper, Switch, TextArea } from '../components/ui.tsx'
import { effortOf, modeOf, isBw } from '../lib/history.ts'
import { exOr } from '../lib/exercises.ts'
import { weightIncrement } from '../lib/progression.ts'
import { REST } from '../lib/rotation.ts'
import { starterProgrammeOptions, buildStarterProgramme } from '../lib/starter.ts'
import { exView, viewTarget, exUnitOf } from '../lib/ex-unit.ts'
import {
  programmesOf,
  programmeById,
  programmeStatus,
  newProgramme,
  saveProgramme,
  deleteProgramme,
  resizeWeeks,
  stepWeek,
  cleanWeek,
  currentSchedule,
  startProgramme,
  pauseProgramme,
  resumeProgramme,
  endProgramme,
  repeatProgramme,
  programmeRoutineIds,
  pctWeight,
  rpeAs,
  cleanPct,
  programmeChip,
  MAX_WEEKS,
  REPEAT_BUMP,
} from '../lib/programmes.ts'
import type { AppState, Programme, ProgrammeWeek, RoutineSlot } from '../lib/domain-types.ts'
import type { NavigateFn } from '../router/hooks.tsx'

// Names and blurbs of the starter programmes (lib/starter.ts).
const STARTER_COPY: Record<string, (() => { name: string; about: string }) | undefined> = {
  'strength-4': () => ({
    name: 'Strength block, 4 weeks',
    about: 'Three days on the 5×5 routines, a little heavier every week, then a light week to bounce back.',
  }),
  'hypertrophy-6': () => ({
    name: 'Upper / lower by effort, 6 weeks',
    about: 'Four days. Your progression picks the weights, the effort climbs to RPE 9, then a deload.',
  }),
  'linear-12': () => ({
    name: 'Linear 5×5 style, 12 weeks',
    about: 'Three days of plain linear progression, with a deload every fourth week.',
  }),
}

const RPES = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10]
const rpeText = (rpe: number, S: AppState) => {
  const r = rpeAs(rpe, effortOf(S))
  return `${r.k} ${fmtNum(r.v)}`
}

function weekSummary(w: ProgrammeWeek, S: AppState) {
  const c = cleanWeek(w)
  const parts: string[] = []
  if (c.deload) parts.push('Deload week')
  if (c.rpe != null) parts.push(rpeText(c.rpe, S))
  const n = Object.values(c.t || {}).filter((x) => x.pct != null).length
  if (n) parts.push(n === 1 ? `${n} lift at a %1RM` : `${n} lifts at a %1RM`)
  return parts.length ? parts.join(' · ') : 'Nothing set, progression as usual'
}

function scheduleSummary(S: AppState, p: Programme) {
  const name = (id: string) => (id === REST ? 'Rest day' : (S.routines || []).find((r) => r.id === id)?.name)
  if (p.sequence) return p.sequence.map(name).filter(Boolean).join(' → ')
  return weekOrder(weekStartOf(S))
    .filter((d) => p.days?.[d]?.length)
    .map((d) => `${DAYS[d]} ${(p.days?.[d] || []).map(name).filter(Boolean).join(' + ')}`)
    .join(' · ')
}

function confirmStart(p: Programme) {
  confirmSheet({
    title: `Start “${p.name || 'Programme'}”?`,
    message: 'Its schedule takes over your plan until you end it. Then your plan comes back as it was.',
    confirmText: 'Start programme',
    onConfirm: () => {
      useStore.getState().update((s) => {
        startProgramme(s, p.id)
      })
      useUI.getState().toast('Week 1 starts now. Have fun!')
    },
  })
}
function confirmEnd(name: string) {
  confirmSheet({
    title: `End “${name || 'Programme'}”?`,
    message: 'Your plan from before it comes back.',
    confirmText: 'End programme',
    onConfirm: () =>
      useStore.getState().update((s) => {
        endProgramme(s)
      }),
  })
}

/** The running programme's card: where it stands, and what to do with it. */
function RunningCard({ S, nav }: { S: AppState; nav: NavigateFn }) {
  const update = useStore((s) => s.update)
  const st = programmeStatus(S)
  if (!st) return null
  const p = st.programme
  return (
    <div className="card prog-run">
      <div className="row between" style={{ gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div className="lbl2">Running now</div>
          <div className="ttl prog-name">{p.name || 'Programme'}</div>
        </div>
        <span className="tag acc">{programmeChip(S)}</span>
      </div>
      {!st.done && (
        <div className={'prog-bar ' + stylex.props(styles.progBar).className} aria-hidden="true">
          <span style={{ width: `${(st.week / st.weeks) * 100}%` }} />
        </div>
      )}
      {!st.done && st.current && (
        <div className="small dim" style={{ marginTop: 6 }}>
          {weekSummary(st.current, S)}
        </div>
      )}
      {st.done ? (
        <>
          <div className="small" style={{ margin: '8px 0' }}>
            {`“${p.name || 'Programme'}” is done. Nicely lifted. What next?`}
          </div>
          <div className="prog-actions">
            <Button
              size="sm"
              variant="tinted"
              onClick={() =>
                update((s) => {
                  repeatProgramme(s, todayISO(), REPEAT_BUMP)
                })
              }
            >
              Again, a bit heavier
            </Button>
            <Button
              size="sm"
              variant="tinted"
              onClick={() =>
                update((s) => {
                  repeatProgramme(s)
                })
              }
            >
              Run it again
            </Button>
            <Button
              size="sm"
              onClick={() =>
                update((s) => {
                  endProgramme(s)
                })
              }
            >
              Back to my plan
            </Button>
          </div>
          <div className="small dim" style={{ marginTop: 6 }}>
            {`Heavier means every %1RM goes up ${fmtNum(REPEAT_BUMP)} points.`}
          </div>
        </>
      ) : (
        <div className="prog-actions">
          {st.paused ? (
            <Button
              size="sm"
              variant="tinted"
              icon="play"
              onClick={() =>
                update((s) => {
                  resumeProgramme(s)
                })
              }
            >
              Resume
            </Button>
          ) : (
            <Button
              size="sm"
              variant="tinted"
              icon="pause"
              onClick={() =>
                update((s) => {
                  pauseProgramme(s)
                })
              }
            >
              Pause
            </Button>
          )}
          <Button size="sm" onClick={() => nav('/plan/prog/' + p.id)}>
            Edit
          </Button>
          <Button size="sm" variant="danger" onClick={() => confirmEnd(p.name)}>
            End programme
          </Button>
        </div>
      )}
    </div>
  )
}

export default function Programmes() {
  const nav = useNavigate()
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const list = programmesOf(S)
  const runningId = programmeStatus(S)?.programme.id

  const create = () => {
    const p = newProgramme(S, 'My programme', 4)
    if (!p) return
    update((s) => {
      saveProgramme(s, p)
    })
    nav('/plan/prog/' + p.id)
  }
  const addStarter = (id: string) => {
    const built = buildStarterProgramme(id, STARTER_COPY[id]?.().name ?? '')
    if (!built) return
    update((s) => {
      s.routines = [...(s.routines || []), ...built.routines]
      saveProgramme(s, built.programme)
    })
    useUI
      .getState()
      .toast(
        built.routines.length === 1
          ? `Added with ${built.routines.length} new routine.`
          : `Added with ${built.routines.length} new routines.`,
      )
    nav('/plan/prog/' + built.programme.id)
  }

  return (
    <div className="narrow">
      <div className="hdr">
        <button className="iconbtn" data-back="/plan" onClick={() => nav('/plan')} aria-label="Plan">
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, margin: '0 12px', minWidth: 0 }}>
          <h1>Programmes</h1>
          <div className="sub">Your routines as a block of weeks, each week with its own %1RM or RPE.</div>
        </div>
      </div>
      <RunningCard S={S} nav={nav} />
      <Section title="Your programmes">
        {list.length ? (
          list.map((p) => (
            <Row
              key={p.id}
              icon="calendar"
              title={p.name || 'Programme'}
              accessory="chevron"
              subtitle={
                (p.weeks.length === 1 ? `${p.weeks.length} week` : `${p.weeks.length} weeks`) +
                (p.id === runningId ? ' · ' + 'running' : '')
              }
              onClick={() => nav('/plan/prog/' + p.id)}
            />
          ))
        ) : (
          <EmptyState inSection text="No programmes yet. Make one from your plan, or grab a starter below.">
            <Button variant="tinted" icon="plus" onClick={create}>
              New programme
            </Button>
          </EmptyState>
        )}
      </Section>
      {list.length > 0 && (
        <Button variant="tinted" icon="plus" onClick={create}>
          New programme
        </Button>
      )}
      <Section
        title="Starter programmes"
        footer="Each adds its own routines, so your plan stays as it is until you start it."
      >
        {starterProgrammeOptions().map((o) => {
          const c = STARTER_COPY[o.id]?.()
          if (!c) return null
          return (
            <Row
              key={o.id}
              icon="clipboard"
              title={c.name}
              accessory="chevron"
              subtitle={c.about + ' ' + (o.days === 1 ? `${o.days} day a week` : `${o.days} days a week`)}
              onClick={() => addStarter(o.id)}
            />
          )
        })}
      </Section>
    </div>
  )
}

/** The exercises a programme can give a %1RM: loaded, rep-counted lifts of its routines, once each. */
function liftsOf(S: AppState, p: Programme): RoutineSlot[] {
  const ids = programmeRoutineIds(S, p)
  const out = new Map<string, RoutineSlot>()
  for (const r of S.routines || []) {
    if (!ids.includes(r.id)) continue
    for (const cfg of r.ex || []) if (!out.has(cfg.id) && modeOf(cfg) === 'reps' && !isBw(cfg)) out.set(cfg.id, cfg)
  }
  return [...out.values()]
}

interface WeekSheetProps {
  id: string
  index: number
  close: () => void
}

function WeekSheet({ id, index, close }: WeekSheetProps) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const p = programmeById(S, id)
  if (!p || !p.weeks[index]) return null
  const w = p.weeks[index]
  // `fn` may hand back loose values (an rpe of null to clear it): cleanWeek tidies them.
  const setWeek = (fn: (week: ProgrammeWeek) => unknown) =>
    update((s) => {
      const cur = programmeById(s, id)
      if (!cur) return
      const weeks = cur.weeks.slice()
      weeks[index] = cleanWeek(fn(clone(weeks[index] || {})))
      saveProgramme(s, { ...cur, weeks })
    })
  const setPct = (exId: string, v: number | null) =>
    setWeek((x) => {
      const tgt = { ...(x.t || {}) }
      const pct = cleanPct(v)
      if (pct == null) {
        const { pct: _, ...rest } = tgt[exId] || {}
        tgt[exId] = rest
      } else tgt[exId] = { ...(tgt[exId] || {}), pct }
      return { ...x, t: tgt }
    })
  return (
    <>
      <h3>{`Week ${index + 1} of ${p.weeks.length}`}</h3>
      <div className="sect-b" style={{ marginBottom: 14 }}>
        <Row
          icon="chartLineSlash"
          iconTint="var(--orange)"
          title="Deload week"
          subtitle="Lighter weights, and its sessions do not count toward progression."
        >
          <Switch checked={w.deload === true} onChange={(v: boolean) => setWeek((x) => ({ ...x, deload: v }))} />
        </Row>
      </div>
      <div className="small muted" style={{ margin: '0 2px 6px' }}>
        Effort for the week
      </div>
      <div className="chips" style={{ marginBottom: 14 }}>
        <button className={'chip' + (w.rpe == null ? ' on' : '')} onClick={() => setWeek((x) => ({ ...x, rpe: null }))}>
          None
        </button>
        {RPES.map((v) => (
          <button
            key={v}
            className={'chip' + (w.rpe === v ? ' on' : '')}
            onClick={() => setWeek((x) => ({ ...x, rpe: v }))}
          >
            {rpeText(v, S)}
          </button>
        ))}
      </div>
      <div className="small muted" style={{ margin: '0 2px 6px' }}>
        %1RM per lift
      </div>
      <div className="sect-b prog-lifts" style={{ marginBottom: 6 }}>
        {liftsOf(S, p).map((cfg) => {
          const pct = w.t?.[cfg.id]?.pct ?? null
          // Worked out and rounded in the lift's own weight unit (#657): 5 lb steps on a lb-pinned bar.
          const unit = exUnitOf(S, cfg.id)
          const est =
            pct != null
              ? pctWeight(exView(S, cfg.id), cfg.id, pct, { step: weightIncrement(viewTarget(S, cfg.id, cfg), unit) })
              : null
          return (
            <div key={cfg.id} className="lrow prog-lift">
              <span className="lrow-m">
                <span className="lrow-t">{exerciseNameText(exOr(cfg.id))}</span>
                {pct != null && (
                  <span className="lrow-s">
                    {est != null ? `about ${fmtNum(est) + ' ' + unit}` : 'Log a set first to work this out'}
                  </span>
                )}
              </span>
              <PctField
                pct={pct}
                onChange={(v) => setPct(cfg.id, v)}
                label={`%1RM for ${exerciseNameText(exOr(cfg.id))}`}
              />
            </div>
          )
        })}
      </div>
      <div className="small dim" style={{ margin: '0 2px 14px' }}>
        Empty leaves the weight to your progression. A %1RM is worked out from your best estimated 1RM.
      </div>
      {index > 0 && (
        <Button variant="tinted" icon="copy" onClick={() => setWeek(() => stepWeek(p.weeks[index - 1]))}>
          Same as last week, a bit heavier
        </Button>
      )}
      <Button variant="primary" onClick={close} style={{ marginTop: 8 }}>
        Done
      </Button>
    </>
  )
}
const clone = (v: ProgrammeWeek): ProgrammeWeek => JSON.parse(JSON.stringify(v))

// A %1RM typed digit by digit: "7" on the way to "75" is no target yet, and saving it would clear
// the field under the finger. Saved once it is one (30 to 110), cleared on leaving it otherwise.
interface PctFieldProps {
  pct: number | null
  onChange: (pct: number | null) => void
  label: string
}

function PctField({ pct, onChange, label }: PctFieldProps) {
  const [v, setV] = useState<number | null>(pct)
  return (
    <span
      className={'prog-pct ' + stylex.props(styles.progPct).className}
      onBlur={() => {
        if (cleanPct(v) == null) {
          setV(null)
          if (pct != null) onChange(null)
        }
      }}
    >
      <NumberField
        nullable
        value={v}
        aria-label={label}
        onChange={(n) => {
          setV(n)
          if (cleanPct(n) != null) onChange(n)
        }}
      />
      <i>%</i>
    </span>
  )
}
const weekSheet = (id: string, index: number) =>
  useUI.getState().openSheet((close) => <WeekSheet id={id} index={index} close={close} />)

function ProgrammeGoal({ goal, onSave }: { goal: string; onSave: (goal: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? goal
  const clean = cleanProgrammeGoal(value)
  return (
    <Section title="Goal" footer="Your coach uses this goal when reviewing your training.">
      <form
        style={{ display: 'grid', gap: 8, padding: 12, justifyItems: 'start' }}
        onSubmit={(event) => {
          event.preventDefault()
          if (clean === goal) return
          onSave(clean)
          setDraft(null)
        }}
      >
        <TextArea
          aria-label="Goal"
          placeholder="What do you want to achieve by the end of this programme?"
          value={value}
          maxLength={PROGRAMME_GOAL_MAX}
          rows={4}
          style={{ width: '100%' }}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" size="sm" variant="tinted" disabled={clean === goal}>
          Save goal
        </Button>
      </form>
    </Section>
  )
}

export function ProgrammeEdit() {
  const nav = useNavigate()
  const { id } = useParams()
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const p = programmeById(S, id)
  if (!p)
    return (
      <div className="narrow">
        <div className="hdr">
          <button
            className="iconbtn"
            data-back="/plan/programmes"
            onClick={() => nav('/plan/programmes')}
            aria-label="Programmes"
          >
            <Icon name="chevronLeft" />
          </button>
        </div>
        <div className="empty">This programme is gone.</div>
      </div>
    )
  const pid = p.id
  const st = programmeStatus(S)
  const running = st?.programme.id === pid
  const edit = (fn: (cur: Programme) => Programme) =>
    update((s) => {
      const cur = programmeById(s, id)
      if (cur) saveProgramme(s, fn(cur))
    })
  const summary = scheduleSummary(S, p)
  const remove = () =>
    confirmSheet({
      title: `Delete “${p.name || 'Programme'}”?`,
      message: running ? 'It is running: ending it brings your plan back. Its routines stay.' : 'Its routines stay.',
      confirmText: 'Delete',
      danger: true,
      onConfirm: () => {
        update((s) => {
          deleteProgramme(s, pid)
        })
        nav('/plan/programmes')
      },
    })

  return (
    <div className="narrow">
      <div className="hdr">
        <button
          className="iconbtn"
          data-back="/plan/programmes"
          onClick={() => nav('/plan/programmes')}
          aria-label="Programmes"
        >
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, margin: '0 12px', minWidth: 0 }}>
          <input
            className="input"
            defaultValue={p.name}
            aria-label="Name"
            style={{ fontWeight: 600, fontSize: 'var(--fs-title3)', letterSpacing: '-.021em', width: '100%' }}
            onChange={(e) => {
              const v = e.target.value.trim()
              edit((cur) => ({ ...cur, name: v || 'Programme' }))
            }}
          />
        </div>
      </div>
      {running && <RunningCard S={S} nav={nav} />}
      <ProgrammeGoal key={p.id} goal={p.goal || ''} onSave={(goal: string) => edit((cur) => ({ ...cur, goal }))} />
      <div className="sect-b" style={{ marginBottom: 16 }}>
        <div className="lrow prog-weeks">
          <span className="lrow-m">
            <span className="lrow-t">Weeks</span>
          </span>
          <Stepper
            value={p.weeks.length}
            min={1}
            max={MAX_WEEKS}
            decimal={false}
            ariaLabel="Weeks"
            onChange={(n: number) => edit((cur) => ({ ...cur, weeks: resizeWeeks(cur.weeks, n) }))}
          />
        </div>
        <Row
          icon={p.sequence ? 'swap' : 'calendar'}
          title={p.sequence ? 'Rotation' : 'Schedule'}
          subtitle={
            summary || 'No schedule yet. Put routines on your week or in a loop in Plan, then take it over here.'
          }
        />
        <Row
          icon="download"
          title="Use my current plan"
          subtitle="The schedule in your plan right now becomes this programme’s."
          onClick={() =>
            edit((cur) => {
              const { days: _days, sequence: _sequence, ...rest } = cur
              return { ...rest, ...currentSchedule(S) }
            })
          }
        />
      </div>
      <Section title="Weeks" footer="The week is the calendar week: week 1 is the one you start in. A pause holds it.">
        {p.weeks.map((w, i) => (
          <Row
            key={i}
            title={`Week ${i + 1}`}
            subtitle={weekSummary(w, S)}
            accessory="chevron"
            icon={w.deload ? 'chartLineSlash' : 'chartLine'}
            iconTint={w.deload ? 'var(--orange)' : undefined}
            className={running && st && st.week === i + 1 && !st.done ? 'prog-now' : ''}
            onClick={() => weekSheet(pid, i)}
          />
        ))}
      </Section>
      <div className="prog-actions col">
        {!running && (
          <Button variant="primary" icon="play" disabled={!summary} onClick={() => confirmStart(p)}>
            Start programme
          </Button>
        )}
        <Button variant="tinted" icon="share" onClick={() => exportProgrammeFile(pid)}>
          Share programme
        </Button>
        <Button variant="danger" icon="trash" onClick={remove}>
          Delete programme
        </Button>
      </div>
    </div>
  )
}
