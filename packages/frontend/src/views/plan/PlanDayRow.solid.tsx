/** @jsxImportSource @solidjs/web */
// One weekday on Plan's Schedule: what is on it at a glance, and a tap to change it (dayAssignSheet
// picks one routine, several for a combined day, or a rest day). migration-plan.md, C7a.
import { Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { DAYN, DAYS, exCount, routineCount } from '../../lib/format.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { deriveSessionName } from '../../lib/session-merge.ts'
import { tappable } from '../../solid/tappable.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { dayAssignSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { MiniBodyMap } from './react-plan-parts.ts'

export default function PlanDayRow(props: { day: number; routines: Routine[]; today: boolean }) {
  const body = useStore.select((s) => s.S.body)
  const rs = () => props.routines
  return (
    <div
      class="item plan-day"
      data-day={props.day}
      aria-label={DAYN[props.day]}
      {...tappable(() => dayAssignSheet(props.day))}
    >
      <span class={'plan-day-n' + (props.today ? ' today' : '')} aria-hidden="true">
        {DAYS[props.day]}
      </span>
      <span class={'lrow-i' + (rs().length ? '' : ' rest')}>
        <Icon name={rs().length ? glyphOf(rs()[0]?.emoji) : 'moon'} />
      </span>
      <div class="grow">
        <div class="tt">{rs().length ? deriveSessionName(rs().map((r) => r.name)) : 'Rest day'}</div>
        <div class="ss">
          {rs().length === 1
            ? exCount(rs()[0]?.ex.length ?? 0)
            : rs().length
              ? routineCount(rs().length)
              : 'Tap to plan something'}
        </div>
      </div>
      <Show when={rs().length > 0}>
        <ReactIsland component={MiniBodyMap} props={{ routines: rs(), body: body(), tour: 'plan-body' }} />
      </Show>
      <Icon name="chevronRight" class="chev" />
    </div>
  )
}
