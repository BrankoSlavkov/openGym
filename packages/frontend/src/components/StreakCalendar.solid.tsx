/** @jsxImportSource @solidjs/web */
import { componentStyles } from './StreakCalendar.styles.ts'
import { sx } from '../solid/sx.ts'
import { styles } from './StreakCalendar.styles.ts'
import { createMemo, createSignal, For, Match, Show, Switch, untrack } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { fmtDate } from '../lib/format.ts'
import { explainWeek, explainMissedDay, freezeLine, ruleNote } from '../lib/streak-explain.ts'
import { streakRuleSheet } from './sheets/solid-sheets-lazy.ts'
import { StreakFlame, Freezes, FreezeGlyph } from './Streak.solid.tsx'
import Icon from './Icon.solid.tsx'
import { Button } from './ui.solid.ts'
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
function MarkGlyph(props: { s: string; tag?: string | null }) {
  return (
    <Switch fallback={<span class={'wk-ring' + (props.s === 'open' ? ' open' : '')} aria-hidden="true" />}>
      <Match when={props.s === 'on'}>
        <StreakFlame />
      </Match>
      <Match when={props.s === 'frozen'}>
        <span class="wk-frz">
          <FreezeGlyph />
        </span>
      </Match>
      <Match when={props.s === 'excused'}>
        <span class="wk-exc" aria-hidden="true">
          <Icon name={props.tag === 'travel' ? 'globe' : props.tag === 'injured' ? 'warning' : 'cloud'} />
        </span>
      </Match>
    </Switch>
  )
}

/** The mark at the end of a calendar row. */
export function WeekMark(
  props: WeekProps & { wk: string; selected?: boolean; onSelect: (week: string | null) => void },
) {
  const label = () => `Week of ${fmtDate(props.wk)}: ${weekMarkLabel(props.entry?.s ?? '')}`
  return (
    <Show when={props.entry} fallback={<span class="cal-wk" aria-hidden="true" />}>
      {(entry) => (
        <button
          type="button"
          class={'cal-wk is-' + entry().s + (props.selected ? ' sel' : '')}
          data-wk={props.wk}
          aria-label={label()}
          aria-pressed={props.selected ? 'true' : 'false'}
          title={label()}
          onClick={() => props.onSelect(props.selected ? null : props.wk)}
        >
          <MarkGlyph s={entry().s} tag={entry().tag} />
        </button>
      )}
    </Show>
  )
}

/** Explain the selected week or missed planned day. Read out when it changes. */
export function WeekNote(props: WeekProps & { day?: string | null; onOpenDay?: (day: string) => void }) {
  const rule = useStore.select((s) => s.S.streakRule)
  const note = createMemo(() => (props.wk && !props.day ? ruleNote({ streakRule: rule() }, props.wk) : ''))
  return (
    <div class="wk-note small" aria-live="polite" data-wk-note>
      <Switch fallback={<span class="muted">Tap a week's mark to see how it counted.</span>}>
        <Match when={props.day}>
          {(day) => (
            <>
              <span class={'wk-note-g ' + sx(null, styles.wkNoteG).class} aria-hidden="true">
                <span class="wk-ring miss" />
              </span>
              <span class="grow">
                <b>{fmtDate(day(), true)}.</b> {explainMissedDay(props.entry)}
                <Show when={props.onOpenDay}>
                  <button
                    type="button"
                    class={'wk-note-a ' + sx(null, styles.wkNoteA).class}
                    onClick={() => props.onOpenDay?.(day())}
                  >
                    Open this day
                  </button>
                </Show>
              </span>
            </>
          )}
        </Match>
        <Match when={props.wk ? props.entry : null}>
          {(entry) => (
            <>
              <span class={'wk-note-g ' + sx(null, styles.wkNoteG).class} aria-hidden="true">
                <MarkGlyph s={entry().s} tag={entry().tag} />
              </span>
              <span>
                <b>{`Week of ${fmtDate(props.wk ?? '')}`}.</b> {explainWeek(entry())}
                <Show when={note()}>
                  <span class={'wk-note-r ' + sx(null, styles.wkNoteR).class}> {note()}</span>
                </Show>
              </span>
            </>
          )}
        </Match>
      </Switch>
    </div>
  )
}

/** The four marks and their names, one quiet row under the calendar's dots. */
export function StreakLegend() {
  return (
    <div class="cal-legend wk-legend" data-wk-legend>
      <For each={['on', 'frozen', 'missed', 'open']}>
        {(s) => (
          <span>
            <span class="wk-legend-g" aria-hidden="true">
              <MarkGlyph s={s} />
            </span>
            {weekMarkLabel(s)}
          </span>
        )}
      </For>
    </div>
  )
}

/** How it works, in four lines, for the rule in force (lib/streak-rule.js): once by itself, then
    behind the (i) beside the streak. Its link opens the rule's picker. */
export function StreakHowTo(props: { onDone: () => void; rule?: StreakRuleId }) {
  const rule = () => props.rule ?? 'generous'
  return (
    <div class={'streak-howto ' + sx(null, componentStyles.streakHowto).class} data-streak-howto data-rule={rule()}>
      <div class={'streak-howto-t ' + sx(null, styles.streakHowtoT).class}>How your streak works</div>
      <ul>
        <li>
          <span class="wk-legend-g" aria-hidden="true">
            <MarkGlyph s="on" />
          </span>
          Every week with at least one workout adds one.
        </li>
        {rule() === 'off' ? (
          <li>
            <span class="wk-legend-g" aria-hidden="true">
              <MarkGlyph s="missed" />
            </span>
            No freezes on your rule: a week without a workout starts it over.
          </li>
        ) : (
          <>
            <li>
              <span class="wk-legend-g" aria-hidden="true">
                <MarkGlyph s="frozen" />
              </span>
              {rule() === 'gentle'
                ? 'Every 4th week you train earns a freeze. You can bank 1.'
                : 'Every 4th week you train earns a freeze. You can bank 2.'}
            </li>
            <li>
              <span class="wk-legend-g" aria-hidden="true">
                <MarkGlyph s="missed" />
              </span>
              {rule() === 'gentle'
                ? 'Miss a week and a freeze covers it: the streak keeps going, that week just adds nothing. Two missed weeks in a row, and it starts over.'
                : 'Miss a week and a freeze covers it: the streak keeps going, that week just adds nothing. No freeze left, and it starts over.'}
            </li>
          </>
        )}
        <li>
          <span class="wk-legend-g" aria-hidden="true">
            <MarkGlyph s="excused" />
          </span>
          Sick or travelling? Mark a day of that week with a day note and the week is excused, no freeze spent (a few
          times a year).
        </li>
        <li>
          <span class="wk-legend-g" aria-hidden="true">
            <MarkGlyph s="open" />
          </span>
          This week stays open until it ends. No pressure yet.
        </li>
      </ul>
      <div class="row" style={{ gap: '8px', 'flex-wrap': 'wrap' }}>
        <Button size="sm" variant="tinted" onClick={() => props.onDone()}>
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
export function StreakSummary(props: { info: StreakInfo; help?: boolean }) {
  const seen = useStore.select((s) => s.S.streakHelpSeen === true)
  const update = useStore.getState().update
  const [open, setOpen] = createSignal(untrack(() => props.help || !seen()))
  const done = () => {
    setOpen(false)
    if (!seen())
      update((s) => {
        s.streakHelpSeen = true
      })
  }
  return (
    <div class={'streak-sum ' + sx(null, styles.streakSum).class} data-streak-sum>
      <div class={'streak-sum-top ' + sx(null, styles.streakSumTop).class}>
        <span class={'streak-sum-flame ' + sx(null, styles.streakSumFlame).class} aria-hidden="true">
          <StreakFlame lit={props.info.current > 0} />
        </span>
        <div class="grow">
          <div class={'streak-sum-n ' + sx(null, styles.streakSumN).class}>{`${props.info.current} week streak`}</div>
          <div class="muted small">Weeks in a row with at least one workout.</div>
        </div>
        <button
          type="button"
          class="iconbtn streak-sum-i"
          aria-expanded={open() ? 'true' : 'false'}
          aria-label="How your streak works"
          onClick={() => (open() ? done() : setOpen(true))}
        >
          <Icon name="info" />
        </button>
      </div>
      <div class="streak-sum-frz small">
        <Freezes n={props.info.freezes} max={props.info.max} />
        <span class="muted">{freezeLine(props.info)}</span>
      </div>
      <Show when={open()}>
        <StreakHowTo onDone={done} rule={props.info.rule} />
      </Show>
    </div>
  )
}
