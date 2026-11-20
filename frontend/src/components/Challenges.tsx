import { componentStyles } from './Challenges.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './Challenges.styles.ts'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useStore, type ProfileState } from '../store/useStore.ts'
import type { AppState, WeightUnit } from '../lib/domain-types.ts'
import Icon from './Icon.tsx'
import CardHead from './CardHead.tsx'
import { Medal, PartyBanner, PARTY_MS, TIERS } from './Streak.tsx'
import {
  monthKeyOf,
  shiftMonth,
  monthChallenges,
  progressOf,
  newlyDone,
  savePicks,
  markDone,
  isGold,
  cleanChallenges,
  storedMonth,
  shelfOf,
  challengesOn,
  hiddenFor,
  factsFor,
  type ChallengeProgress,
} from '../lib/challenges.ts'
import { EXIDX } from '../lib/exercises.ts'
import { fmtDate, exerciseNameText } from '../lib/format.ts'
import { challengeTitle, challengeCount, monthLabel, doneLine } from '../lib/challenge-copy.ts'

/* The monthly challenges (lib/challenges.js): Home's card with the month's three and their
   progress, a small party when one is done, and Stats' card with the trophy shelf. */

// An exercise's name as the app shows it, else the one saved with the workout.
const exName = (id: string, saved: string | null) => (EXIDX[id] ? exerciseNameText(EXIDX[id]) : saved || id)

// The first days of a month say why the goals changed.
const NEW_MONTH_DAYS = 3

/** The month's three as rows with a bar each; a done one turns green with a check by its count.
    A challenge with a list behind it (the new exercises) opens to show what counted. */
interface ChallengeRowsProps {
  progress: ChallengeProgress[]
  unit?: WeightUnit
}

function ChallengeRows({ progress, unit }: ChallengeRowsProps) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className={'ch-list ' + stylex.props(styles.chList).className}>
      {progress.map((p) => {
        const title = challengeTitle(p, unit)
        const list = Array.isArray(p.items) ? p.items : null
        const shown = !!list && open === p.id
        const body = (
          <>
            <span className="ch-ic" aria-hidden="true">
              <Icon name={p.done ? 'checkCircle' : p.icon} />
            </span>
            <div className={'ch-body ' + stylex.props(styles.chBody).className}>
              <div className={'ch-t ' + stylex.props(styles.chT).className}>
                <span className={'ch-name ' + stylex.props(styles.chName).className}>{title}</span>
                <span className="ch-n pbar-n">
                  {p.done && <Icon name="check" className={'ch-ok ' + stylex.props(styles.chOk).className} />}
                  {challengeCount(p, unit)}
                  {list && (
                    <Icon
                      name={shown ? 'chevronUp' : 'chevronDown'}
                      className={'ch-chev ' + stylex.props(styles.chChev).className}
                    />
                  )}
                </span>
              </div>
              <div
                className="pbar ch-bar"
                role="progressbar"
                aria-label={title}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(p.pct * 100)}
              >
                <i style={{ '--p': Math.min(1, Math.max(0, p.pct)) }} />
              </div>
            </div>
          </>
        )
        if (!list)
          return (
            <div key={p.id} className={'ch-row' + (p.done ? ' done' : '')} data-challenge={p.id}>
              {body}
            </div>
          )
        return (
          <div key={p.id} className="ch-item" data-challenge={p.id}>
            <button
              type="button"
              className={'ch-row ch-open' + (p.done ? ' done' : '')}
              aria-expanded={shown}
              onClick={() => setOpen((o) => (o === p.id ? null : p.id))}
            >
              {body}
            </button>
            {shown &&
              (list.length ? (
                <ul className={'ch-items ' + stylex.props(componentStyles.chItems).className}>
                  {list.map((x) => (
                    <li key={x.id}>
                      <span className={'ch-item-n ' + stylex.props(styles.chItemN).className}>
                        {exName(x.id, x.name)}
                      </span>
                      <span className={'ch-item-d ' + stylex.props(styles.chItemD).className}>{fmtDate(x.d)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ch-items-none small muted">
                  None yet. Any exercise you log for the first time this month counts.
                </p>
              ))}
          </div>
        )
      })}
    </div>
  )
}

/** One challenge done, or all three: said once, the way the streak's party says a week is done.
    The medal is the month's next tier (bronze, silver, gold), a gold month gets the crown. */
interface Party {
  gold: boolean
  n: number
  title: string
  at: number
}

function ChallengeParty({ party, onClose }: { party: Party; onClose: () => void }) {
  useEffect(() => {
    const tm = setTimeout(() => onClose(), PARTY_MS)
    return () => clearTimeout(tm)
  }, [party, onClose])
  const text = party.gold ? 'All three done. Gold month!' : `Challenge done: ${party.title}. New badge!`
  const icon = party.gold ? (
    <Icon name="crown" className="ch-crown" />
  ) : (
    <Medal tier={TIERS[Math.max(0, Math.min(2, (party.n || 1) - 1))]} />
  )
  return <PartyBanner text={text} icon={icon} className={'ch-party' + (party.gold ? ' gold' : '')} onClose={onClose} />
}

/** Home: this month's challenges. Folds to one line, × hides it until next month, off in Settings. */
export interface ChallengesCardProps {
  S: AppState
  now?: Date
}

export function ChallengesCard({ S, now = new Date() }: ChallengesCardProps) {
  const sandbox = useStore((s) => s.tourSandbox)
  const [party, setParty] = useState<Party | null>(null)
  const closeParty = useCallback(() => setParty(null), [])
  const key = monthKeyOf(now)
  const on = challengesOn(S) && !hiddenFor(S, key) && (S.workouts || []).length > 0
  const month = useMemo(
    () => (on ? monthChallenges(S, key) : null),
    [on, key, S.challenges, S.workouts, S.bodyweight, S.unit, S.weekStart],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  const progress = useMemo(() => (month ? progressOf(S, month) : []), [month, S.workouts, S.bodyweight, S.unit]) // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = month ? newlyDone(month, progress) : []
  const freshKey = fresh.join(',')

  // Keep the month's picks once shown, and every challenge reached as done (its badge). The
  // practice copy of the app tour never writes or celebrates.
  useEffect(() => {
    if (!month || sandbox) return
    const { update } = useStore.getState()
    if (fresh.length) {
      let gold = false,
        n = 1
      update((s) => {
        markDone(s, key, fresh, month.picked)
        const m = cleanChallenges(s.challenges)?.[key]
        gold = isGold(m)
        n = m?.done.length || 1
      })
      const p = progress.find((x) => x.id === fresh[0])
      setParty({ gold, n, title: p ? challengeTitle(p, S.unit) : '', at: Date.now() })
    } else if (!month.stored)
      update((s) => {
        savePicks(s, key, month.picked)
      })
    // Last month's goals reached on its last evening, with the app opened only now: the badge
    // still counts, quietly.
    const prev = shiftMonth(key, -1)
    const pm = storedMonth(S, prev)
    if (pm && pm.picked.length && !isGold(pm)) {
      const m = { key: prev, picked: pm.picked, done: pm.done }
      const late = newlyDone(m, progressOf(S, m, factsFor(S, [prev])[prev]))
      if (late.length)
        update((s) => {
          markDone(s, prev, late, pm.picked)
        })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, month?.stored, freshKey, sandbox])

  if (!month) return null
  const folded = S.challengesFold === true
  const done = progress.filter((p) => p.done).length
  const gold = progress.length > 0 && done === progress.length
  const prevMonth = storedMonth(S, shiftMonth(key, -1))
  const newMonth = now.getDate() <= NEW_MONTH_DAYS && !!prevMonth && !isGold(prevMonth)
  const update = (fn: (s: ProfileState) => void) => useStore.getState().update(fn)
  return (
    <div className={'card challenges' + (gold ? ' gold' : '')} data-challenges>
      <CardHead
        icon={gold ? 'crown' : 'target'}
        tint={gold ? 'var(--yellow)' : 'var(--orange)'}
        eyebrow={
          <>
            {monthLabel(key)} · {doneLine(done, progress.length)}
          </>
        }
        title="This month’s challenges"
        toggle={{
          expanded: !folded,
          onToggle: () =>
            update((s) => {
              s.challengesFold = !folded
            }),
        }}
        action={
          <button
            type="button"
            className="iconbtn"
            onClick={() =>
              update((s) => {
                s.challengesHidden = key
              })
            }
            aria-label="Hide until next month"
          >
            <Icon name="xmark" />
          </button>
        }
      />
      {folded ? (
        <div className="ch-mini" aria-hidden="true">
          {progress.map((p) => (
            <span key={p.id} className={'pbar' + (p.done ? ' done' : '')}>
              <i style={{ '--p': Math.min(1, Math.max(0, p.pct)) }} />
            </span>
          ))}
        </div>
      ) : (
        <ChallengeRows progress={progress} unit={S.unit} />
      )}
      {!folded && gold && (
        <div className="ch-note small">
          <Icon name="crown" className="ch-crown" /> Gold month. Take a bow.
        </div>
      )}
      {!folded && !gold && newMonth && <div className="ch-note small muted">New month, new challenges.</div>}
      {party && <ChallengeParty party={party} onClose={closeParty} />}
    </div>
  )
}

/** Stats: this month's progress and the trophy shelf, one shelf per month with a badge. */
export function ChallengesStatsCard({ S, now = new Date() }: ChallengesCardProps) {
  const key = monthKeyOf(now)
  const on = challengesOn(S)
  const month = useMemo(
    () => (on ? monthChallenges(S, key) : null),
    [on, key, S.challenges, S.workouts, S.bodyweight, S.unit, S.weekStart],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  const progress = useMemo(() => (month ? progressOf(S, month) : []), [month, S.workouts, S.bodyweight, S.unit]) // eslint-disable-line react-hooks/exhaustive-deps
  const shelf = useMemo(() => shelfOf(S), [S.challenges]) // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState(false)
  if (!month && !shelf.length) return null
  // Folded to one line on Stats (stats redesign): the month and how many are done, the rows and
  // the trophy shelf a tap away. Local to this card: Home's fold (S.challengesFold) is its own.
  const summary = month
    ? monthLabel(key) + ' · ' + doneLine(progress.filter((p) => p.done).length, progress.length)
    : 'Trophy shelf'
  return (
    <div className={'card challenges-stats' + (open ? ' open' : '')} data-challenge-shelf>
      <button type="button" className="card-fold" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className={'card-fold-t ' + stylex.props(styles.cardFoldT).className}>
          <span className={'card-fold-k ' + stylex.props(styles.cardFoldK).className}>Challenges</span>
          <span className={'card-fold-s ' + stylex.props(styles.cardFoldS).className}>{summary}</span>
        </span>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} className="chev" />
      </button>
      {open && (
        <div className={'card-fold-b ' + stylex.props(styles.cardFoldB).className}>
          {month && <ChallengeRows progress={progress} unit={S.unit} />}
          <h3 className={'ch-shelf-h ' + stylex.props(styles.chShelfH).className}>Trophy shelf</h3>
          {shelf.length ? (
            <div className={'ch-shelf ' + stylex.props(styles.chShelf).className} role="list">
              {shelf.map((m) => (
                <div
                  key={m.key}
                  role="listitem"
                  className={'ch-month' + (m.gold ? ' gold' : '')}
                  aria-label={
                    (m.gold ? 'Gold month' + ': ' : '') + `${monthLabel(m.key)}: ${m.done} of ${m.total} challenges`
                  }
                >
                  {m.gold && <Icon name="crown" className="ch-crown" aria-hidden="true" />}
                  <span className="ch-medals" aria-hidden="true">
                    {Array.from({ length: m.done }, (_, i) => (
                      <Medal key={i} className="got" tier={m.gold ? 'gold' : TIERS[Math.min(i, 2)]} />
                    ))}
                    {Array.from({ length: Math.max(0, m.total - m.done) }, (_, i) => (
                      <span key={'e' + i} className={'ch-slot ' + stylex.props(styles.chSlot).className} />
                    ))}
                  </span>
                  <span className="ch-m">{monthLabel(m.key, { short: true })}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className={'ch-shelf-empty ' + stylex.props(componentStyles.chShelfEmpty).className}>
              <span className="ch-medals" aria-hidden="true">
                {TIERS.slice(0, 3).map((tr) => (
                  <Medal key={tr} tier="locked" />
                ))}
              </span>
              <span className="small muted">Every challenge you finish puts a badge here, one shelf per month.</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
