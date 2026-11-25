import * as stylex from '@stylexjs/stylex'
import { styles } from './Ladders.styles.ts'
import { useRef, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { exerciseNameFor, exerciseNameClass } from '../lib/exercise-name.ts'
import { nameIn, said } from '../lib/a11y-name.ts'
import { uid, exerciseNameText } from '../lib/format.ts'
import { exOr } from '../lib/exercises.ts'
import { allLadders, reachedRung, saveLadder, deleteLadder, STEPS_MAX, NAME_MAX } from '../lib/ladders.ts'
import { LADDER_TOP, LADDER_BOTTOM } from '../lib/progression.ts'
import { exerciseDetailSheet, exercisePicker, confirmSheet } from '../sheets.tsx'
import { DEFAULT_GLYPH, glyphOf } from '../lib/glyphs.ts'
import Icon from './Icon.tsx'
import type { LadderDef } from '../lib/ladders.ts'
import type { AppState, ExerciseId, Routine, RoutineSlot } from '../lib/domain-types.ts'
import { Button, TextField } from './ui.tsx'

/* Skill ladders (lib/ladders.js): bodyweight chains from easier to harder. Exercises → Ladders
   lists each one with the rungs you reached, and Train it puts the next rung into a routine on
   the Skill ladder rule (lib/progression.js), which names the rung after it once every set hits
   the top. Your own chains are made and edited here too. */

// The built-in chains' names.
const NAME: Record<string, (() => string) | undefined> = {
  'push-up': () => 'Push-up ladder',
  'pull-up': () => 'Pull-up ladder',
  dip: () => 'Dip ladder',
  squat: () => 'Single-leg squat ladder',
  hinge: () => 'Hinge ladder',
  core: () => 'Core ladder',
  handstand: () => 'Handstand ladder',
}
const ladderName = (l: LadderDef): string => (l.own ? (l.name ?? '') : NAME[l.id]?.() || l.id)

/** A rung as it starts in a routine: three sets climbing from 5 to 12 reps on the ladder rule. */
const rungEntry = (id: ExerciseId): RoutineSlot => ({
  id,
  sets: 3,
  reps: LADDER_TOP,
  repsMin: LADDER_BOTTOM,
  weight: 0,
  mode: 'reps',
  bodyweight: true,
  prog: 'ladder',
})

interface TrainItProps {
  ladder: LadderDef
  rung: number
  close: () => void
}

function TrainIt({ ladder, rung, close }: TrainItProps) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  // rung is always a step of the ladder (LadderCard clamps it); '' only satisfies the type.
  const id = ladder.steps[rung] ?? ''
  const ex = exOr(id)
  const put = (rid: string) => {
    let name = ''
    update((s) => {
      let r: Routine | undefined = rid === '_new' ? undefined : s.routines.find((x) => x.id === rid)
      if (!r) {
        const made: Routine = { id: uid(), name: ladderName(ladder), emoji: DEFAULT_GLYPH, ex: [] }
        s.routines.push(made)
        r = made
      }
      // A rung of this ladder already in the routine moves up instead of a second one joining.
      const at = r.ex.findIndex((e) => ladder.steps.includes(e.id))
      const had = r.ex[at]
      if (had) r.ex[at] = { ...had, ...rungEntry(id), sets: had.sets || 3 }
      else r.ex.push(rungEntry(id))
      name = r.name
    })
    close()
    useUI.getState().toast(`${exerciseNameText(ex)} is in ${name}, on the Skill ladder rule.`)
  }
  return (
    <>
      <h3 className={exerciseNameClass(ex)}>{`Train ${exerciseNameFor(ex)}`}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        {`Three sets, from ${LADDER_BOTTOM} up to ${LADDER_TOP} reps. Every set at ${LADDER_TOP} and the next rung is yours.`}
      </div>
      <div className="list">
        {S.routines.map((r) => (
          <button type="button" key={r.id} className="item" onClick={() => put(r.id)}>
            <span className="lrow-i">
              <Icon name={glyphOf(r.emoji)} />
            </span>
            <span className="grow">
              <span className="tt">{r.name}</span>
            </span>
            {r.ex.some((e) => ladder.steps.includes(e.id)) && <span className="tag">moves up</span>}
            <Icon name="plus" className="chev" />
          </button>
        ))}
        <button type="button" className="item" onClick={() => put('_new')}>
          <span className="lrow-i" style={{ background: 'var(--surface-3)' }}>
            <Icon name="plusCircle" />
          </span>
          <span className="grow">
            <span className="tt">New routine</span>
          </span>
          <Icon name="plus" className="chev" />
        </button>
      </div>
    </>
  )
}

interface LadderCardProps {
  S: AppState
  ladder: LadderDef
  onEdit: (ladder: LadderDef) => void
}

function LadderCard({ S, ladder, onEdit }: LadderCardProps) {
  const top = reachedRung(S, ladder)
  const next = Math.min(ladder.steps.length - 1, top + 1)
  const ui = useUI.getState()
  return (
    <div className="card ladder-card" data-ladder={ladder.id}>
      <div className="row between" style={{ alignItems: 'baseline', gap: 8 }}>
        <h3 style={{ margin: 0 }}>{ladderName(ladder)}</h3>
        <span className="small muted">
          {top < 0
            ? 'Not started'
            : top >= ladder.steps.length - 1
              ? 'Top rung reached'
              : `Rung ${top + 1} of ${ladder.steps.length}`}
        </span>
      </div>
      <ol className={'ladder-steps ' + stylex.props(styles.ladderSteps).className} aria-label={ladderName(ladder)}>
        {ladder.steps.map((id, i) => {
          const ex = exOr(id)
          const state = i <= top ? 'done' : i === next ? 'next' : 'todo'
          return (
            <li key={id} className={'ladder-step is-' + state}>
              <button type="button" onClick={() => exerciseDetailSheet(ex)}>
                <span className="ladder-dot" aria-hidden="true">
                  {state === 'done' ? <Icon name="check" /> : null}
                </span>
                <span className={'ladder-n ' + exerciseNameClass(ex)}>{exerciseNameFor(ex)}</span>
                {state === 'next' && (
                  <span className={'ladder-tag ' + stylex.props(styles.ladderTag).className}>
                    {top < 0 ? 'Start here' : 'Next up'}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ol>
      <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <Button
          size="sm"
          variant="tinted"
          icon="plus"
          aria-label={nameIn(ladderName(ladder), 'Train it')}
          onClick={() => ui.openSheet((close) => <TrainIt ladder={ladder} rung={next} close={close} />)}
        >
          Train it
        </Button>
        {ladder.own && (
          <Button
            size="sm"
            variant="ghost"
            aria-label={nameIn(ladderName(ladder), 'Edit')}
            onClick={() => onEdit(ladder)}
          >
            Edit
          </Button>
        )}
      </div>
    </div>
  )
}

/** Make or edit one of your own chains: a name and the rungs, easiest first. */
function LadderEditor({ ladder, close }: { ladder: LadderDef | null; close: () => void }) {
  const update = useStore((s) => s.update)
  const nameRef = useRef<HTMLInputElement>(null)
  const [steps, setSteps] = useState<ExerciseId[]>(ladder?.steps || [])
  const move = (i: number, d: number) =>
    setSteps((list) => {
      const n = [...list]
      const j = i + d
      const a = n[i]
      const b = n[j]
      if (j < 0 || j >= n.length || a === undefined || b === undefined) return n
      n[i] = b
      n[j] = a
      return n
    })
  const add = () =>
    exercisePicker(
      (ex: { id: ExerciseId }) =>
        setSteps((list) => (list.includes(ex.id) || list.length >= STEPS_MAX ? list : [...list, ex.id])),
      { title: 'Add a rung' },
    )
  const save = () => {
    const name = (nameRef.current?.value || '').trim() || 'My ladder'
    let ok: LadderDef | null = null
    update((s) => {
      ok = saveLadder(s, { id: ladder?.id, name, steps })
    })
    if (!ok) {
      useUI.getState().toast('A ladder needs at least two rungs.')
      return
    }
    close()
    useUI.getState().toast(`Saved “${name}”.`)
  }
  const remove = () =>
    ladder &&
    confirmSheet({
      title: `Delete “${ladder.name}”?`,
      message: 'The exercises and your history stay. Only the ladder goes.',
      confirmText: 'Delete',
      danger: true,
      onConfirm: () => {
        update((s) => {
          deleteLadder(s, ladder.id)
        })
        close()
      },
    })
  return (
    <div className="ladder-edit">
      <h3>{ladder ? 'Edit ladder' : 'New ladder'}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Easiest first. The Skill ladder rule moves you one rung up when every set hits the top.
      </div>
      <TextField
        ref={nameRef}
        defaultValue={ladder?.name || ''}
        placeholder="Ladder name"
        maxLength={NAME_MAX}
        aria-label="Ladder name"
      />
      <ol className="list ladder-edit-list" style={{ marginTop: 12 }}>
        {steps.map((id, i) => (
          <li key={id} className="item">
            <span className={'ladder-num ' + stylex.props(styles.ladderNum).className} aria-hidden="true">
              {i + 1}
            </span>
            <span className="grow tt">{exerciseNameFor(exOr(id))}</span>
            <button
              type="button"
              className="iconbtn"
              aria-label={`Move ${said(exerciseNameText(exOr(id)))} up`}
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              <Icon name="chevronUp" />
            </button>
            <button
              type="button"
              className="iconbtn"
              aria-label={`Move ${said(exerciseNameText(exOr(id)))} down`}
              disabled={i === steps.length - 1}
              onClick={() => move(i, 1)}
            >
              <Icon name="chevronDown" />
            </button>
            <button
              type="button"
              className="iconbtn"
              aria-label={`Remove ${said(exerciseNameText(exOr(id)))}`}
              onClick={() => setSteps((list) => list.filter((x) => x !== id))}
            >
              <Icon name="xmark" />
            </button>
          </li>
        ))}
      </ol>
      {steps.length < STEPS_MAX && (
        <Button variant="tinted" icon="plus" onClick={add}>
          Add a rung
        </Button>
      )}
      <div style={{ height: 12 }} />
      <Button variant="primary" disabled={steps.length < 2} onClick={save}>
        Save
      </Button>
      {ladder && (
        <>
          <div style={{ height: 8 }} />
          <Button variant="ghost" className="danger" onClick={remove}>
            Delete ladder
          </Button>
        </>
      )}
    </div>
  )
}

function LaddersSheet() {
  const S = useStore((s) => s.S)
  const ui = useUI.getState()
  const edit = (l: LadderDef | null) => ui.openSheet((close) => <LadderEditor ladder={l} close={close} />)
  return (
    <div className="ladders">
      <h3 style={{ marginBottom: 2 }}>Skill ladders</h3>
      <div className="muted small" style={{ marginBottom: 14 }}>
        Bodyweight moves from easier to harder. Own every set at the top of the range and the next rung is yours.
      </div>
      {allLadders(S).map((l) => (
        <LadderCard key={(l.own ? 'own:' : '') + l.id} S={S} ladder={l} onEdit={edit} />
      ))}
      <Button variant="tinted" icon="plus" onClick={() => edit(null)}>
        Make your own ladder
      </Button>
    </div>
  )
}

export const laddersSheet = () => useUI.getState().openSheet(() => <LaddersSheet />)
