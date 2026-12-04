/** @jsxImportSource @solidjs/web */
// The whole proposal, as it was, read-only.
import * as stylex from '@stylexjs/stylex'
import { createMemo, createSignal, For, Match, Show, Switch } from 'solid-js'
import type { ProfileState } from '../../store/useStore.ts'
import { fmtDate, weekStartOf, isoOf } from '../../lib/format.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import type { CoachLogEntry } from '../../lib/domain-types.ts'
import { adaptTitle } from '../../components/workout-coach/adapt-core.ts'
import { sx } from '../../solid/sx.ts'
import { pcard, recapState as badge } from '../../coach.styles.ts'
import ChangeRow from './ChangeRow.solid.tsx'
import DebriefBody from './DebriefBody.solid.tsx'
import EvidenceLine from './EvidenceLine.solid.tsx'
import Insights from './Insights.solid.tsx'
import { kindLabel, suggestions } from './log-words.ts'
import Notes from './Notes.solid.tsx'
import { logViewOf, type LogView, type LoggedDecision } from './proposal-data.ts'
import RoutineBlock from './RoutineBlock.solid.tsx'
import RoutineTabs from './RoutineTabs.solid.tsx'
import WeekStrip from './WeekStrip.solid.tsx'

const FINE = { 'font-size': 'var(--fs-footnote)' }
const FLUSH = { 'padding-inline': '0' }

export default function ProposalDetail(props: { entry: CoachLogEntry; S: ProfileState }) {
  const entry = createMemo(() => logViewOf(props.entry))
  const kind = createMemo(() => entry().kind)
  const title = () =>
    kind() === 'create'
      ? entry().bundle?.name || 'Coach plan'
      : kind() === 'debrief'
        ? entry().workout.name || 'Workout'
        : suggestions(entry().decisions.length)
  return (
    <div {...stylex.attrs(pcard.detail)}>
      <div {...sx(null, pcard.hd)} style={FLUSH}>
        <div {...sx(null, pcard.eyebrow)}>
          {kindLabel(kind())} · {fmtDate(isoOf(new Date(entry().at ?? 0)))}
        </div>
        <h2 {...sx(null, pcard.h)}>{title()}</h2>
        <Show when={entry().summary}>{(text) => <p {...sx(null, pcard.sum)}>{text()}</p>}</Show>
        <Show when={entry().dismissed}>
          <p {...sx(null, pcard.sum)} style={{ color: 'var(--red)' }}>
            You declined this.
          </p>
        </Show>
        <EvidenceLine evidence={entry().evidence} />
      </div>

      <Switch>
        <Match when={kind() === 'review'}>
          <Insights S={props.S} window={entry().evidence} />
          <For each={entry().decisions} keyed={(d) => d.id}>
            {(d) => (
              <ChangeRow c={d()} S={props.S} stale={d().status === 'stale'} badge={<Decision status={d().status} />} />
            )}
          </For>
          <Notes notes={entry().notes} />
        </Match>
        <Match when={kind() === 'create'}>
          <Plan entry={entry()} S={props.S} />
        </Match>
        <Match when={kind() === 'adapt'}>
          <For each={entry().decisions} keyed={(d) => d.id}>
            {(d) => (
              <div {...sx('pcard-chg', pcard.chg)}>
                <div {...sx(null, pcard.chgBody)}>
                  <div {...sx(null, pcard.chgTitle)}>{adaptTitle(asAdapt(d()))}</div>
                  <div {...sx(null, pcard.chgWhy)}>{d().why}</div>
                </div>
                <Decision status={d().status === 'accepted' ? 'accepted' : 'declined'} />
              </div>
            )}
          </For>
        </Match>
        <Match when={kind() === 'debrief'}>
          <DebriefBody p={entry()} S={props.S} />
        </Match>
        <Match when={kind() === 'revert'}>
          <p {...sx(null, pcard.sum)}>Reverted the last Coach changes.</p>
        </Match>
      </Switch>
      <div style={{ height: '10px' }} />
    </div>
  )
}

const asAdapt = (d: LoggedDecision) => ({ ...d, before: typeof d.before === 'number' ? d.before : undefined })

/** What became of one change. */
function Decision(props: { status: string | undefined }) {
  const yes = () => props.status === 'accepted'
  return (
    <span {...sx(null, badge.base, yes() ? badge.yes : badge.no, badge.inRow)}>
      {yes() ? 'Accepted' : props.status === 'stale' ? 'Expired' : 'Declined'}
    </span>
  )
}

/** An imported plan, as it was. */
function Plan(props: { entry: LogView; S: ProfileState }) {
  const [tab, setTab] = createSignal(0)
  const b = createMemo(() => props.entry.bundle)
  const weekDays = createMemo(() => new Set(Object.keys(b()?.week || {}).map(Number)))
  return (
    <Show
      when={b()}
      fallback={
        <p {...sx(null, pcard.sum)}>This plan was imported before the app kept proposals; only its summary is left.</p>
      }
    >
      {(plan) => (
        <>
          <WeekStrip days={weekDays()} ws={weekStartOf(props.S)} />
          <RoutineTabs routines={plan().routines} tab={tab()} onTab={setTab} style={FLUSH} />
          <Show when={plan().routines[Math.min(tab(), (plan().routines.length || 1) - 1)]}>
            {(r) => <RoutineBlock r={r()} unit={props.S.unit} speedUnit={speedUnitOf(props.S)} />}
          </Show>
          <p {...sx(null, pcard.sum)} style={FINE}>
            {props.entry.rotation
              ? 'Your rotation was set to this plan.'
              : props.entry.scheduled
                ? 'Your week was set to this schedule.'
                : 'Imported without changing your week.'}
          </p>
        </>
      )}
    </Show>
  )
}
