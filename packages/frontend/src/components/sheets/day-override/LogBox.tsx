/** @jsxImportSource @solidjs/web */
// A box in the day sheet for what else happened on the day: its rows (activities or recovery
// sessions, still React, drawn by the caller) and, on today or a past day, a row to log another
// (migration-plan.md, B2; was inline in DayOverrideSheet.tsx).
import { Show, type Element as SolidElement } from 'solid-js'
import { tappable } from '../../../solid/tappable.ts'
import Icon from '../../Icon.solid.tsx'

export interface LogBoxProps {
  /** The row's own classes: `act` (activities) or `rec` (recovery). */
  kind: 'act' | 'rec'
  icon: string
  title: string
  sub: string
  loggable: boolean
  onLog: () => void
  children?: SolidElement
}

export default function LogBox(props: LogBoxProps) {
  return (
    <div class="day-note day-recov" style={{ 'margin-bottom': '14px' }}>
      {props.children}
      <Show when={props.loggable}>
        <div class={'item ' + props.kind + '-row'} {...tappable(() => props.onLog())}>
          <span class={'lrow-i ' + props.kind + '-i'} aria-hidden="true">
            <Icon name={props.icon} />
          </span>
          <div class="grow">
            <div class="tt">{props.title}</div>
            <div class="ss">{props.sub}</div>
          </div>
          <Icon name="plus" class="chev" />
        </div>
      </Show>
    </div>
  )
}
