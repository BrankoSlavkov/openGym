// Shows activities and recovery sessions in the day sheet. Today and past days offer a row
// for logging another entry.
import { Show, type Element as JSXElement } from 'solid-js'
import { tappable } from '../../../solid/tappable.ts'
import Icon from '../../Icon.tsx'

interface LogBoxProps {
  /** The row's own classes: `act` (activities) or `rec` (recovery). */
  kind: 'act' | 'rec'
  icon: string
  title: string
  sub: string
  loggable: boolean
  onLog: () => void
  children?: JSXElement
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
