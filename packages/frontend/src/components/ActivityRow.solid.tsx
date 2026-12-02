/** @jsxImportSource @solidjs/web */
// An activity row. A tap opens the entry to edit or remove.
import { SPORT_ICON, activityName } from '../lib/activities.ts'
import { useStore } from '../store/useStore.ts'
import { tappable } from '../solid/tappable.ts'
import { activitySheet } from './sheets/solid-sheets-lazy.ts'
import Icon from './Icon.solid.tsx'
import { activityLine, type Activity } from './log-row-lines.ts'

export default function ActivityRow(props: { a: Activity; showDate?: boolean }) {
  const unit = useStore.select((s) => s.S.unit)
  return (
    <div class="item act-row" data-activity={props.a.id} {...tappable(() => activitySheet({ id: props.a.id }))}>
      <span
        class="lrow-i act-i"
        aria-hidden="true"
        style={{ width: '34px', height: '34px', 'border-radius': '8px', 'font-size': '19px' }}
      >
        <Icon name={SPORT_ICON[props.a.sport] || 'flag'} />
      </span>
      <div class="grow">
        <div class="tt">{activityName(props.a)}</div>
        <div class="ss">{activityLine({ unit: unit() }, props.a, props.showDate ?? true)}</div>
      </div>
      <Icon name="chevronRight" class="chev" />
    </div>
  )
}
