/** @jsxImportSource @solidjs/web */
import { componentStyles } from './Challenges.styles.ts'
import { sx } from '../solid/sx.ts'
import { styles } from './Challenges.styles.ts'
import { createEffect, createMemo, createSignal, Show } from 'solid-js'
import { createDepsMemo } from '../solid/create-deps-memo.ts'
import { createProfileView } from '../solid/create-profile-view.ts'
import { STATS_FIELDS } from '../views/stats/stats-fields.ts'
import { useStore, type ProfileState } from '../store/useStore.ts'
import type { AppState } from '../lib/domain-types.ts'
import Icon from './Icon.solid.tsx'
import CardHead from './CardHead.solid.tsx'
import { Medal } from './Streak.solid.tsx'
import { PartyBanner, PARTY_MS } from './StreakParty.solid.tsx'
import { TIERS } from './streak-symbols.ts'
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
} from '../lib/challenges.ts'
import { challengeTitle, monthLabel, doneLine } from '../lib/challenge-copy.ts'
import { ChallengeRows } from './ChallengeRows.solid.tsx'

const NEW_MONTH_DAYS = 3

/** One challenge done, or all three: said once, the way the streak's party says a week is done.
    The medal is the month's next tier (bronze, silver, gold), a gold month gets the crown. */
interface Party {
  gold: boolean
  n: number
  title: string
}

function ChallengeParty(props: { party: Party; onClose: () => void }) {
  createEffect(
    () => props.party,
    () => {
      const tm = setTimeout(() => props.onClose(), PARTY_MS)
      return () => clearTimeout(tm)
    },
  )
  return (
    <PartyBanner
      text={props.party.gold ? 'All three done. Gold month!' : `Challenge done: ${props.party.title}. New badge!`}
      icon={
        props.party.gold ? (
          <Icon name="crown" class="ch-crown" />
        ) : (
          <Medal tier={TIERS[Math.max(0, Math.min(2, props.party.n - 1))]} />
        )
      }
      class={'ch-party' + (props.party.gold ? ' gold' : '')}
      onClose={() => props.onClose()}
    />
  )
}

/** Home: this month's challenges. Folds to one line, × hides it until next month, off in Settings. */
interface ChallengesCardProps {
  S: AppState
  now?: Date
}

function createMonth(props: ChallengesCardProps, home = false) {
  const S = createProfileView(() => props.S, STATS_FIELDS.challenges)
  const now = createDepsMemo(
    () => [props.S, props.now],
    () => props.now ?? new Date(),
  )
  const key = createMemo(() => monthKeyOf(now()))
  const on = createMemo(
    () => challengesOn(S()) && (!home || (!hiddenFor(props.S, key()) && (S().workouts?.length ?? 0) > 0)),
  )
  const month = createMemo(() => (on() ? monthChallenges(S(), key()) : null))
  const progress = createMemo(() => {
    const m = month()
    return m ? progressOf(S(), m) : []
  })
  return { S, now, key, month, progress }
}

export function ChallengesCard(props: ChallengesCardProps) {
  const sandbox = useStore.select((s) => s.tourSandbox)
  const [party, setParty] = createSignal<Party | null>(null)
  const { S, now, key, month, progress } = createMonth(props, true)
  const fresh = createMemo(() => {
    const m = month()
    return m ? newlyDone(m, progress()) : []
  })

  // Keep the month's picks once shown, and every challenge reached as done (its badge). The
  // practice copy of the app tour never writes or celebrates.
  const effectKey = createDepsMemo(
    () => [key(), month()?.stored, fresh().join(','), sandbox()],
    () => Symbol(),
  )
  createEffect(effectKey, () => {
    const m = month()
    if (!m || sandbox()) return
    const monthKey = key()
    const ids = fresh()
    const { update } = useStore.getState()
    if (ids.length) {
      let gold = false,
        n = 1
      update((s) => {
        markDone(s, monthKey, ids, m.picked)
        const saved = cleanChallenges(s.challenges)?.[monthKey]
        gold = isGold(saved)
        n = saved?.done.length || 1
      })
      const p = progress().find((x) => x.id === ids[0])
      setParty({ gold, n, title: p ? challengeTitle(p, S().unit) : '' })
    } else if (!m.stored)
      update((s) => {
        savePicks(s, monthKey, m.picked)
      })
    // Last month's goals reached on its last evening, with the app opened only now: the badge
    // still counts, quietly.
    const prev = shiftMonth(monthKey, -1)
    const pm = storedMonth(S(), prev)
    if (pm && pm.picked.length && !isGold(pm)) {
      const m = { key: prev, picked: pm.picked, done: pm.done }
      const late = newlyDone(m, progressOf(S(), m, factsFor(S(), [prev])[prev]))
      if (late.length)
        update((s) => {
          markDone(s, prev, late, pm.picked)
        })
    }
  })

  const folded = () => props.S.challengesFold === true
  const done = createMemo(() => progress().filter((p) => p.done).length)
  const gold = () => progress().length > 0 && done() === progress().length
  const newMonth = createMemo(() => {
    const prev = storedMonth(S(), shiftMonth(key(), -1))
    return now().getDate() <= NEW_MONTH_DAYS && !!prev && !isGold(prev)
  })
  const update = (fn: (s: ProfileState) => void) => useStore.getState().update(fn)
  return (
    <Show when={month()}>
      <div class={'card challenges' + (gold() ? ' gold' : '')} data-challenges>
        <CardHead
          icon={gold() ? 'crown' : 'target'}
          tint={gold() ? 'var(--yellow)' : 'var(--orange)'}
          eyebrow={
            <>
              {monthLabel(key())} · {doneLine(done(), progress().length)}
            </>
          }
          title="This month’s challenges"
          toggle={{
            expanded: !folded(),
            onToggle: () =>
              update((s) => {
                s.challengesFold = !folded()
              }),
          }}
          action={
            <button
              type="button"
              class="iconbtn"
              onClick={() =>
                update((s) => {
                  s.challengesHidden = key()
                })
              }
              aria-label="Hide until next month"
            >
              <Icon name="xmark" />
            </button>
          }
        />
        {folded() ? (
          <div class="ch-mini" aria-hidden="true">
            {progress().map((p) => (
              <span class={'pbar' + (p.done ? ' done' : '')}>
                <i style={{ '--p': String(Math.min(1, Math.max(0, p.pct))) }} />
              </span>
            ))}
          </div>
        ) : (
          <ChallengeRows progress={progress()} unit={S().unit} />
        )}
        {!folded() && gold() && (
          <div class="ch-note small">
            <Icon name="crown" class="ch-crown" /> Gold month. Take a bow.
          </div>
        )}
        {!folded() && !gold() && newMonth() && <div class="ch-note small muted">New month, new challenges.</div>}
        <Show when={party()}>{(p) => <ChallengeParty party={p()} onClose={() => setParty(null)} />}</Show>
      </div>
    </Show>
  )
}

/** Stats: this month's progress and the trophy shelf, one shelf per month with a badge. */
export function ChallengesStatsCard(props: ChallengesCardProps) {
  const { S, key, month, progress } = createMonth(props)
  const shelf = createDepsMemo(
    () => [S().challenges],
    () => shelfOf(S()),
  )
  const [open, setOpen] = createSignal(false)
  const summary = () =>
    month()
      ? monthLabel(key()) + ' · ' + doneLine(progress().filter((p) => p.done).length, progress().length)
      : 'Trophy shelf'
  return (
    <Show when={month() || shelf().length}>
      <div class={'card challenges-stats' + (open() ? ' open' : '')} data-challenge-shelf>
        <button
          type="button"
          class="card-fold"
          aria-expanded={open() ? 'true' : 'false'}
          onClick={() => setOpen((o) => !o)}
        >
          <span class={'card-fold-t ' + sx(null, styles.cardFoldT).class}>
            <span class={'card-fold-k ' + sx(null, styles.cardFoldK).class}>Challenges</span>
            <span class={'card-fold-s ' + sx(null, styles.cardFoldS).class}>{summary()}</span>
          </span>
          <Icon name={open() ? 'chevronUp' : 'chevronDown'} class="chev" />
        </button>
        <Show when={open()}>
          <div class={'card-fold-b ' + sx(null, styles.cardFoldB).class}>
            {month() && <ChallengeRows progress={progress()} unit={S().unit} />}
            <h3 class={'ch-shelf-h ' + sx(null, styles.chShelfH).class}>Trophy shelf</h3>
            {shelf().length ? (
              <div class={'ch-shelf ' + sx(null, styles.chShelf).class} role="list">
                {shelf().map((m) => (
                  <div
                    role="listitem"
                    class={'ch-month' + (m.gold ? ' gold' : '')}
                    aria-label={
                      (m.gold ? 'Gold month' + ': ' : '') + `${monthLabel(m.key)}: ${m.done} of ${m.total} challenges`
                    }
                  >
                    {m.gold && <Icon name="crown" class="ch-crown" aria-hidden="true" />}
                    <span class="ch-medals" aria-hidden="true">
                      {Array.from({ length: m.done }, (_, i) => (
                        <Medal class="got" tier={m.gold ? 'gold' : TIERS[Math.min(i, 2)]} />
                      ))}
                      {Array.from({ length: Math.max(0, m.total - m.done) }, () => (
                        <span class={'ch-slot ' + sx(null, styles.chSlot).class} />
                      ))}
                    </span>
                    <span class="ch-m">{monthLabel(m.key, { short: true })}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div class={'ch-shelf-empty ' + sx(null, componentStyles.chShelfEmpty).class}>
                <span class="ch-medals" aria-hidden="true">
                  {TIERS.slice(0, 3).map(() => (
                    <Medal tier="locked" />
                  ))}
                </span>
                <span class="small muted">Every challenge you finish puts a badge here, one shelf per month.</span>
              </div>
            )}
          </div>
        </Show>
      </div>
    </Show>
  )
}
