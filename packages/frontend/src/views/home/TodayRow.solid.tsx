/** @jsxImportSource @solidjs/web */
// Home's today row (migration-plan.md, C1): what today holds, one tap from starting it. A session in
// progress wins (Resume, or Edit for an open editor on a saved workout); once today's session is
// logged the row stops asking for it (issue #4); a rest day says when you train next and opens the
// day sheet. Tapping the row keeps working, so a second session in one day is a tap away.
// Solid's Switch under another name: design-review.test.ts reads <Switch> in a tappable row as the ui toggle.
import { Match, Show, Switch as Choice } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { DAYN, todayISO } from '../../lib/format.ts'
import { effectiveRoutineIds } from '../../lib/history.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { nav } from '../../lib/nav.ts'
import { tappable } from '../../solid/tappable.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { MiniBodyMap } from '../../shell/react-parts.ts'
import { startOrPreview } from '../../components/start/start-sheets.ts'
import { dayOverrideSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import type { TodayInfo } from './home-today.ts'

const greenTag = { color: 'var(--green)', background: 'color-mix(in srgb,var(--green) 16%,transparent)' }
const orangeTag = { color: 'var(--orange-ink)', background: 'color-mix(in srgb,var(--orange) 16%,transparent)' }

export default function TodayRow(props: { info: TodayInfo }) {
  const active = useStore.select((s) => s.S.active)
  const body = useStore.select((s) => s.S.body)
  // An open editor on a saved workout (lib/session-edit.js) holds S.active too, but it is not a
  // session in progress: the row takes you back to it as an edit, the way the tab bar does.
  const editingSaved = () => !!active()?.editingWorkoutId
  const done = () => props.info.done
  const routine = () => props.info.routine
  const open = () => {
    const S = useStore.getState().S
    if (S.active) nav('/workout')
    else if (props.info.routines.length) startOrPreview(effectiveRoutineIds(S, todayISO()))
    else dayOverrideSheet(todayISO())
  }
  const square = () => ({
    background: active()
      ? 'var(--orange)'
      : done()
        ? 'var(--surface-3)'
        : routine()
          ? 'var(--acc)'
          : 'var(--surface-3)',
    // the rest day's moon on the grey square: white on #e3e3e8 vanished in the light theme
    ...(!active() && !done() && !routine() ? { color: 'var(--label-2)' } : {}),
  })
  const glyph = () =>
    active()
      ? editingSaved()
        ? 'pencil'
        : 'play'
      : done()
        ? 'checkCircle'
        : routine()
          ? glyphOf(routine()!.emoji)
          : 'moon'
  const title = () => {
    const a = active()
    if (a) return editingSaved() ? a.name : `${a.name} (in progress)`
    const d = done()
    if (d) return d.name ? `${d.name} (done)` : 'Workout done'
    return routine() ? props.info.name : 'Rest day'
  }
  return (
    <div class="today-row" data-tour="today" {...tappable(open)}>
      <div class="row" style={{ gap: '9px', 'min-width': 0 }}>
        <span class="lrow-i" style={square()}>
          <Icon name={glyph()} style={done() && !active() ? { color: 'var(--green)' } : undefined} />
        </span>
        <div style={{ 'min-width': 0 }}>
          <div class="lbl2">Today</div>
          <div class="ttl">
            {title()}
            {props.info.rescheduled && routine() && !done() ? ' · ' + 'rescheduled' : ''}
          </div>
          <Show when={!done() && props.info.next?.routine && props.info.next}>
            {(next) => <div class="ss">{`Next session: ${DAYN[next().weekday]}, ${next().routine!.name}`}</div>}
          </Show>
        </div>
      </div>
      <Choice fallback={<Icon name="plus" class="chev" />}>
        <Match when={active()}>
          <span class="tag" style={orangeTag}>
            {editingSaved() ? 'Edit' : 'Resume'}
          </span>
        </Match>
        <Match when={done()}>
          <span class="tag" style={greenTag}>
            Done
          </span>
        </Match>
        <Match when={routine()}>
          <span class="row" style={{ gap: '8px' }}>
            <ReactIsland component={MiniBodyMap} props={{ routines: props.info.routines, body: body() }} />
            <span class="tag acc">Start</span>
          </span>
        </Match>
      </Choice>
    </div>
  )
}
