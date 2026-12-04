/** @jsxImportSource @solidjs/web */
// The date picker's header: the arrows and the title that switches between the day grid and the
// month grid (migration-plan.md, B2; was `head` in DateField.tsx). The title is read out on change.
import { componentStyles } from '../DateField.styles.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../Icon.solid.tsx'

export interface PickerHeadProps {
  prevLabel: string
  nextLabel: string
  onPrev: () => void
  onNext: () => void
  prevOff: boolean
  nextOff: boolean
  title: string
  titleLabel: string
  onTitle: () => void
  /** The day grid is showing (the title's chevron points down). */
  days: boolean
}

export default function PickerHead(props: PickerHeadProps) {
  return (
    <div class="row between datep-head">
      <button
        type="button"
        class="iconbtn"
        onClick={() => props.onPrev()}
        disabled={props.prevOff}
        aria-label={props.prevLabel}
      >
        <Icon name="chevronLeft" />
      </button>
      <button
        type="button"
        {...sx('datep-title', componentStyles.datepTitle)}
        onClick={() => props.onTitle()}
        aria-label={props.title + ', ' + props.titleLabel}
        data-datep-title
      >
        <span class="datep-t" aria-hidden="true">
          {props.title}
        </span>
        <Icon name={props.days ? 'chevronDown' : 'chevronUp'} />
      </button>
      <span class="vh" aria-live="polite">
        {props.title}
      </span>
      <button
        type="button"
        class="iconbtn"
        onClick={() => props.onNext()}
        disabled={props.nextOff}
        aria-label={props.nextLabel}
      >
        <Icon name="chevronRight" />
      </button>
    </div>
  )
}
