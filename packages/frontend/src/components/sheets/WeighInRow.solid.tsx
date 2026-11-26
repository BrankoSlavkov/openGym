/** @jsxImportSource @solidjs/web */
// One weigh-in with its delete button, in the log sheet's recent three and in the full list
// (migration-plan.md, B2; was in WeighInsSheet.tsx). Tapping the date and time opens it to change its
// weight, time or day (#859).
// The full list asks first (`confirm`): it is months of history scrolled through on a phone, and a
// stray tap on one of its trash buttons took a past weigh-in with nothing to bring it back. The log
// sheet's three are the ones just typed, where taking back a typo in one tap is the point.
// Either way the toast offers Undo (#756): the weigh-in comes back as it was, and the store
// records it as added back (stampDeletions, or the reading stamped anew), so a device that synced
// the removal keeps it too. `dayShown` false leaves the date out (it heads the day's group).
import { fmtDate, fmtNum } from '../../lib/format.ts'
import { readingTime, removeWeighIn, restoreWeighIn } from '../../lib/weigh-ins.ts'
import type { WeighIn, WeightUnit } from '../../lib/domain-types.ts'
import Icon from '../Icon.solid.tsx'
import { bwSheet } from './BwSheet.solid.tsx'
import { confirmSheet } from './ConfirmSheet.solid.tsx'
import { ui, update, updateGet } from './shared/store.ts'

export interface WeighInRowProps {
  d: string
  r: WeighIn
  unit: WeightUnit
  confirm?: boolean
  dayShown?: boolean
}

export default function WeighInRow(props: WeighInRowProps) {
  const time = () => readingTime(props.r)
  const shown = () => props.dayShown !== false
  const delEntry = () => {
    const undo = updateGet((s) => removeWeighIn(s, props.d, props.r.id))
    if (!undo) return
    ui().toast('Weigh-in deleted', {
      action: 'Undo',
      onAction: () =>
        update((s) => {
          restoreWeighIn(s, undo)
        }),
    })
  }
  const when = () =>
    [shown() ? fmtDate(props.d, true) : '', time()].filter(Boolean).join(' · ') || fmtDate(props.d, true)
  // For a screen reader the day is always said (P4): a day's second weigh-in shows only its time,
  // and "Delete weigh-in, 06:30" would be the name of one button per day.
  const whenSaid = () => [fmtDate(props.d, true), time()].filter(Boolean).join(' · ')
  const ask = () =>
    confirmSheet({
      title: 'Delete weigh-in?',
      message: `${whenSaid()} · ${fmtNum(props.r.w)} ${props.unit}`,
      confirmText: 'Delete',
      danger: true,
      onConfirm: delEntry,
    })
  return (
    <div class={'row between bw-row' + (shown() ? '' : ' bw-sub')} data-reading={props.r.id}>
      <button
        type="button"
        class="bw-when-btn small muted"
        onClick={() => bwSheet({ edit: { d: props.d, id: props.r.id } })}
        aria-label={'Edit weigh-in' + ', ' + whenSaid()}
      >
        {when()}
      </button>
      <span class="row" style={{ gap: '12px' }}>
        <b>
          {fmtNum(props.r.w)} {props.unit}
        </b>
        <button
          class="iconbtn"
          data-tour="weighin-del"
          style={{
            width: '32px',
            height: '30px',
            'border-radius': '8px',
            'font-size': 'var(--fs-subhead)',
            color: 'var(--red)',
          }}
          onClick={() => (props.confirm ? ask() : delEntry())}
          aria-label={'Delete weigh-in' + ', ' + whenSaid()}
        >
          <Icon name="trash" />
        </button>
      </span>
    </div>
  )
}
