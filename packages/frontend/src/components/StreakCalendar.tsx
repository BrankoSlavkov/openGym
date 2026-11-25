import { componentStyles } from './StreakCalendar.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './StreakCalendar.styles.ts'
import { useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { fmtDate } from '../lib/format.ts'
import { explainWeek, explainMissedDay, freezeLine, ruleNote } from '../lib/streak-explain.ts'
import { streakRuleSheet } from './StreakRule.tsx'
import { StreakFlame, Freezes, FreezeGlyph } from './Streak.tsx'
import Icon from './Icon.tsx'
import { Button } from './ui.tsx'
import type { StreakInfo, WeekLog } from '../../../api/coach/core/streak.ts'
import type { StreakRuleId } from '../lib/domain-types.ts'

type WeekProps = { wk?: string | null; entry?: WeekLog | null }
const MARK_LABELS: Record<string, string> = {
  on: 'Counted',
  frozen: 'Frozen',
  excused: 'Excused',
  open: 'Still open',
}

/* The streak, explained where you look at it: the month calendar (sheets.tsx Calendar) puts a
   mark at the end of every week (flame, freeze, missed, still open), washes a frozen week in the
   freeze's colour, and says in one line why a tapped week counted the way it did. Above it, what
   the number counts and the freezes, and the first time, four lines on how it all works.
   Discord, 11-04: a 43-week streak through a visibly patchy October read as a bug, and nobody
   knew what the snowflakes were. The walk itself is lib/streak.js; this only shows it. */

const weekMarkLabel = (s: string) => MARK_LABELS[s] || 'Missed'

/** A week's mark: the flame, the freeze, a hollow ring (missed) or a dashed one (this week, open). */
function MarkGlyph({ s, tag = null }: { s: string; tag?: string | null }) {
  if (s === 'on') return <StreakFlame />
  if (s === 'frozen')
    return (
      <span className="wk-frz">
        <FreezeGlyph />
      </span>
    )
  // A sick, travel or injured week (api/coach/core/streak.ts): the day note's own icon.
  if (s === 'excused')
    return (
      <span className="wk-exc" aria-hidden="true">
        <Icon name={tag === 'travel' ? 'globe' : tag === 'injured' ? 'warning' : 'cloud'} />
      </span>
    )
  return <span className={'wk-ring' + (s === 'open' ? ' open' : '')} aria-hidden="true" />
}

/** The mark at the end of a calendar row: a button that selects the week, or nothing. */
export function WeekMark({
  wk,
  entry,
  selected,
  onSelect,
}: WeekProps & { wk: string; selected?: boolean; onSelect: (week: string | null) => void }) {
  if (!entry) return <span className="cal-wk" aria-hidden="true" />
  const label = `Week of ${fmtDate(wk)}` + ': ' + weekMarkLabel(entry.s)
  return (
    <button
      type="button"
      className={'cal-wk is-' + entry.s + (selected ? ' sel' : '')}
      data-wk={wk}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      onClick={() => onSelect(selected ? null : wk)}
    >
      <MarkGlyph s={entry.s} tag={entry.tag} />
    </button>
  )
}

/**
 * Under the grid: the tapped week and why, or a tapped missed planned day (`day`, its week's
 * record in `entry`) with what its week made of it and a way to the day itself, or the hint.
 * Read out when it changes.
 */
export function WeekNote({
  wk,
  entry,
  day = null,
  onOpenDay,
}: WeekProps & { day?: string | null; onOpenDay?: (day: string) => void }) {
  // A week judged by a rule picked later on says so (lib/streak-rule.js: never retroactive).
  const note = useStore((s) => (wk && !day ? ruleNote(s.S, wk) : ''))
  return (
    <div className="wk-note small" aria-live="polite" data-wk-note>
      {day ? (
        <>
          <span className={'wk-note-g ' + stylex.props(styles.wkNoteG).className} aria-hidden="true">
            <span className="wk-ring miss" />
          </span>
          <span className="grow">
            <b>{fmtDate(day, true)}.</b> {explainMissedDay(entry)}
            {onOpenDay && (
              <button
                type="button"
                className={'wk-note-a ' + stylex.props(styles.wkNoteA).className}
                onClick={() => onOpenDay(day)}
              >
                Open this day
              </button>
            )}
          </span>
        </>
      ) : wk && entry ? (
        <>
          <span className={'wk-note-g ' + stylex.props(styles.wkNoteG).className} aria-hidden="true">
            <MarkGlyph s={entry.s} tag={entry.tag} />
          </span>
          <span>
            <b>{`Week of ${fmtDate(wk)}`}.</b> {explainWeek(entry)}
            {note ? <span className={'wk-note-r ' + stylex.props(styles.wkNoteR).className}> {note}</span> : null}
          </span>
        </>
      ) : (
        <span className="muted">Tap a week's mark to see how it counted.</span>
      )}
    </div>
  )
}

/** The four marks and their names, one quiet row under the calendar's dots. */
export function StreakLegend() {
  return (
    <div className="cal-legend wk-legend" data-wk-legend>
      {['on', 'frozen', 'missed', 'open'].map((s) => (
        <span key={s}>
          <span className="wk-legend-g" aria-hidden="true">
            <MarkGlyph s={s} />
          </span>
          {weekMarkLabel(s)}
        </span>
      ))}
    </div>
  )
}

/** How it works, in four lines, for the rule in force (lib/streak-rule.js): once by itself, then
    behind the (i) beside the streak. Its link opens the rule's picker. */
export function StreakHowTo({ onDone, rule = 'generous' }: { onDone: () => void; rule?: StreakRuleId }) {
  return (
    <div
      className={'streak-howto ' + stylex.props(componentStyles.streakHowto).className}
      data-streak-howto
      data-rule={rule}
    >
      <div className={'streak-howto-t ' + stylex.props(styles.streakHowtoT).className}>How your streak works</div>
      <ul>
        <li>
          <span className="wk-legend-g" aria-hidden="true">
            <MarkGlyph s="on" />
          </span>
          Every week with at least one workout adds one.
        </li>
        {rule === 'off' ? (
          <li>
            <span className="wk-legend-g" aria-hidden="true">
              <MarkGlyph s="missed" />
            </span>
            No freezes on your rule: a week without a workout starts it over.
          </li>
        ) : (
          <>
            <li>
              <span className="wk-legend-g" aria-hidden="true">
                <MarkGlyph s="frozen" />
              </span>
              {rule === 'gentle'
                ? 'Every 4th week you train earns a freeze. You can bank 1.'
                : 'Every 4th week you train earns a freeze. You can bank 2.'}
            </li>
            <li>
              <span className="wk-legend-g" aria-hidden="true">
                <MarkGlyph s="missed" />
              </span>
              {rule === 'gentle'
                ? 'Miss a week and a freeze covers it: the streak keeps going, that week just adds nothing. Two missed weeks in a row, and it starts over.'
                : 'Miss a week and a freeze covers it: the streak keeps going, that week just adds nothing. No freeze left, and it starts over.'}
            </li>
          </>
        )}
        <li>
          <span className="wk-legend-g" aria-hidden="true">
            <MarkGlyph s="excused" />
          </span>
          Sick or travelling? Mark a day of that week with a day note and the week is excused, no freeze spent (a few
          times a year).
        </li>
        <li>
          <span className="wk-legend-g" aria-hidden="true">
            <MarkGlyph s="open" />
          </span>
          This week stays open until it ends. No pressure yet.
        </li>
      </ul>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <Button size="sm" variant="tinted" onClick={onDone}>
          Got it
        </Button>
        <Button size="sm" variant="ghost" onClick={() => streakRuleSheet()}>
          Change the freeze rule
        </Button>
      </div>
    </div>
  )
}

/**
 * The calendar's head: the streak and what it counts, the freezes with how the next is earned,
 * and the how-to (by itself until "Got it", S.streakHelpSeen, synced; `help` opens it anyway).
 */
export function StreakSummary({ info, help = false }: { info: StreakInfo; help?: boolean }) {
  const seen = useStore((s) => s.S.streakHelpSeen === true)
  const update = useStore((s) => s.update)
  const [open, setOpen] = useState(help || !seen)
  const done = () => {
    setOpen(false)
    if (!seen)
      update((s) => {
        s.streakHelpSeen = true
      })
  }
  return (
    <div className={'streak-sum ' + stylex.props(styles.streakSum).className} data-streak-sum>
      <div className={'streak-sum-top ' + stylex.props(styles.streakSumTop).className}>
        <span className={'streak-sum-flame ' + stylex.props(styles.streakSumFlame).className} aria-hidden="true">
          <StreakFlame lit={info.current > 0} />
        </span>
        <div className="grow">
          <div className={'streak-sum-n ' + stylex.props(styles.streakSumN).className}>
            {`${info.current} week streak`}
          </div>
          <div className="muted small">Weeks in a row with at least one workout.</div>
        </div>
        <button
          type="button"
          className="iconbtn streak-sum-i"
          aria-expanded={open}
          aria-label="How your streak works"
          onClick={() => (open ? done() : setOpen(true))}
        >
          <Icon name="info" />
        </button>
      </div>
      <div className="streak-sum-frz small">
        <Freezes n={info.freezes} max={info.max} />
        <span className="muted">{freezeLine(info)}</span>
      </div>
      {open && <StreakHowTo onDone={done} rule={info.rule} />}
    </div>
  )
}
