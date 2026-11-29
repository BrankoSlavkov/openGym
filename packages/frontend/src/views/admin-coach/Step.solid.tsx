/** @jsxImportSource @solidjs/web */
import { For, type Element as SolidElement } from 'solid-js'
import * as stylex from '@stylexjs/stylex'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'

interface StepProps {
  n: number
  title: string
  hint: SolidElement
  done: boolean
  open: boolean
  forceOpen?: boolean
  stepKey: string
  children: SolidElement
}
export default function Step(props: StepProps) {
  // `stepKey` remounts the <details> when the wizard advances, so the next step unfolds itself.
  return (
    <For each={[props.stepKey]}>
      {() => (
        <details
          {...sx(['adm-step', props.done ? 'done' : 'todo'], adm.step, stylex.defaultMarker())}
          open={props.open || props.forceOpen}
        >
          <summary {...sx(null, adm.stepSummary)}>
            <span {...sx('adm-num', adm.num, props.done && adm.numDone)}>
              {props.done ? <Icon name="check" /> : props.n}
            </span>
            <span {...sx('adm-step-t', adm.stepText)}>
              <b {...sx(null, adm.stepTitle)}>{props.title}</b>
              <span {...sx(null, adm.stepHint, props.done && adm.stepHintDone)}>{props.hint}</span>
            </span>
            <Icon name="chevronRight" {...sx(null, adm.chev)} />
          </summary>
          <div {...sx(null, adm.stepBody)}>{props.children}</div>
        </details>
      )}
    </For>
  )
}
