import * as stylex from '@stylexjs/stylex'
import { styles } from './SessionBuilder.styles.ts'
import { useMemo, useState } from 'react'
import type { RoutineSlot } from '../lib/domain-types.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { exerciseNameFor, exerciseNameClass } from '../lib/exercise-name.ts'
import { uid } from '../lib/format.ts'
import { exOr } from '../lib/exercises.ts'
import { MUSCLE_NAME } from '../lib/muscles.ts'
import { groupOfTerm } from '../lib/muscle-filter.ts'
import { buildSession, swapPick, sessionRoutine, DURATIONS } from '../lib/session-builder.ts'
import { startBuiltSession, exerciseDetailSheet } from '../sheets.tsx'
import { nav } from '../lib/nav.ts'
import { Thumb } from './Media.tsx'
import Icon from './Icon.tsx'
import { Button, Segmented } from './ui.tsx'

/* Tap muscles, get a session (lib/session-builder.js). Opened from Exercises → By muscle once a
   muscle or a group is picked: how long you have, the session it makes with a line on why each
   exercise is there, one exercise swapped or the whole thing shuffled, then Start or Save as
   routine. It reads the active gym, the bench, your own kit and what is still recovering. */

const termName = (term: string) => {
  const g = groupOfTerm(term)
  return g ? g.name : MUSCLE_NAME[term] || term
}
const whyLine = (why: readonly string[]) => why.join(' · ')
const amount = (c: RoutineSlot) => (c.mode === 'time' ? `${c.sets} × ${c.sec} s` : `${c.sets} × ${c.reps}`)

function SessionBuilder({ terms, close }: { terms: readonly string[]; close: () => void }) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const [minutes, setMinutes] = useState(40)
  const [seed, setSeed] = useState(1)
  const [swaps, setSwaps] = useState<[index: number, seed: number][]>([]) // [index, seed] in order, replayed over the base
  const session = useMemo(() => {
    let out = buildSession(S, { terms, minutes, seed })
    for (const [i, sd] of swaps) out = swapPick(S, out, i, { seed: sd })
    return out
  }, [
    S.workouts,
    S.equipProfiles,
    S.activeEquipId,
    S.equipFilterOn,
    S.bench,
    S.dumbbells,
    S.customEx,
    S.favEx,
    terms,
    minutes,
    seed,
    swaps,
  ]) // eslint-disable-line react-hooks/exhaustive-deps
  const title = terms.map(termName).join(' + ')
  const shuffle = () => {
    setSwaps([])
    setSeed((x) => x + 1)
  }
  const swapOne = (i: number) => setSwaps((list) => [...list, [i, seed * 31 + list.length + 7]])
  const start = () =>
    startBuiltSession(
      session.picks.map((p) => p.cfg),
      title,
      close,
    )
  const save = () => {
    const r = sessionRoutine(session, { id: uid(), name: title })
    update((s) => {
      s.routines.push(r)
    })
    close()
    useUI.getState().toast(`Saved as “${r.name}”.`)
    nav('/plan/r/' + r.id)
  }
  const empty = !session.picks.length
  return (
    <div className="sb" data-session-builder>
      <h3 style={{ marginBottom: 2 }}>{`Session for ${title}`}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        {session.profileName
          ? `Built from what “${session.profileName}” has.`
          : 'Built from the whole library. Pick a gym in Settings to narrow it.'}
      </div>
      <Segmented
        value={String(minutes)}
        onChange={(v) => {
          setSwaps([])
          setMinutes(Number(v))
        }}
        options={DURATIONS.map((m) => ({ value: String(m), label: `${m} min` }))}
      />
      {session.tired.length > 0 && (
        <div className="sb-note small" data-sb-tired>
          <Icon name="figureStrength" />
          <span>
            {session.tired.length === 1
              ? `${new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(
                  session.tired.map((m) => (MUSCLE_NAME[m] ?? m)),
                )} is still recovering, so it sits this one out.`
              : `${new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(
                  session.tired.map((m) => (MUSCLE_NAME[m] ?? m)),
                )} are still recovering, so they sit this one out.`}
          </span>
        </div>
      )}
      {session.allTired && (
        <div className="sb-note small" data-sb-alltired>
          <Icon name="info" />
          <span>Everything you picked is still recovering. Here it is anyway, go easy.</span>
        </div>
      )}
      {empty ? (
        <div className="empty" style={{ marginTop: 14 }}>
          <div className="ico">
            <Icon name="kettlebell" />
          </div>
          Nothing here trains that with the equipment you have. Try another muscle or Show all equipment.
        </div>
      ) : (
        <div className="list sb-list" style={{ marginTop: 14 }}>
          {session.picks.map((p, i) => {
            const ex = exOr(p.id)
            return (
              <div key={p.id + ':' + i} className="item sb-item tap-host">
                <Thumb ex={ex} />
                <button type="button" className="grow item-open tap-main" onClick={() => exerciseDetailSheet(ex)}>
                  <span className={'tt ' + exerciseNameClass(ex)}>{exerciseNameFor(ex)}</span>
                  <span className="ss">
                    {amount(p.cfg)}
                    {p.why.length ? ' · ' + whyLine(p.why) : ''}
                  </span>
                </button>
                <button
                  type="button"
                  className="iconbtn"
                  aria-label={`Swap ${exerciseNameFor(ex)}`}
                  title="Swap"
                  onClick={() => swapOne(i)}
                >
                  <Icon name="swap" />
                </button>
              </div>
            )
          })}
        </div>
      )}
      {!empty && (
        <div className="small muted sb-total">
          {`About ${session.minutes} min, ${session.picks.length === 1 ? `${session.picks.length} exercise` : `${session.picks.length} exercises`}.`}
        </div>
      )}
      <div className={'sb-actions ' + stylex.props(styles.sbActions).className}>
        <Button variant="primary" icon="play" disabled={empty} onClick={start}>
          Start workout
        </Button>
        <div className={'sb-actions-2 ' + stylex.props(styles.sbActions2).className}>
          <Button variant="tinted" icon="shuffle" onClick={shuffle}>
            Shuffle
          </Button>
          <Button variant="tinted" icon="clipboard" disabled={empty} onClick={save}>
            Save as routine
          </Button>
        </div>
      </div>
    </div>
  )
}

export const sessionBuilderSheet = (terms: readonly string[]) =>
  useUI.getState().openSheet((close) => <SessionBuilder terms={terms} close={close} />)
