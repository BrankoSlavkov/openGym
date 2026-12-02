/** @jsxImportSource @solidjs/web */
// A recovery row. A tap opens the entry to edit or remove.
import { RECOVERY_ICON, RECOVERY_LABEL } from '../lib/recovery-sessions.ts'
import { tappable } from '../solid/tappable.ts'
import { recoverySheet } from './sheets/solid-sheets-lazy.ts'
import Icon from './Icon.solid.tsx'
import { recoveryLine, type RecoverySession } from './log-row-lines.ts'

export default function RecoveryRow(props: { r: RecoverySession; showDate?: boolean }) {
  return (
    <div class="item rec-row" {...tappable(() => recoverySheet({ id: props.r.id }))}>
      <span
        class="lrow-i rec-i"
        aria-hidden="true"
        style={{ width: '34px', height: '34px', 'border-radius': '8px', 'font-size': '19px' }}
      >
        <Icon name={RECOVERY_ICON[props.r.kind]} />
      </span>
      <div class="grow">
        <div class="tt">{RECOVERY_LABEL[props.r.kind]}</div>
        <div class="ss">{recoveryLine(props.r, props.showDate ?? true)}</div>
      </div>
      <Icon name="chevronRight" class="chev" />
    </div>
  )
}
