import type { ReactNode } from 'react'
import * as stylex from '@stylexjs/stylex'
import Icon from '../../components/Icon.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'

interface StepProps {
  n: number
  title: string
  hint: ReactNode
  done: boolean
  open: boolean
  forceOpen?: boolean
  stepKey: string
  children: ReactNode
}
export default function Step({ n, title, hint, done, open, forceOpen, stepKey, children }: StepProps) {
  // `stepKey` remounts the <details> when the wizard advances, so the next step unfolds itself.
  // On the element itself: React wants a key written out, not spread in with the other props.
  return (
    <details
      key={stepKey}
      {...sx(['adm-step', done ? 'done' : 'todo'], adm.step, stylex.defaultMarker())}
      open={open || forceOpen}
    >
      <summary {...sx(null, adm.stepSummary)}>
        <span {...sx('adm-num', adm.num, done && adm.numDone)}>{done ? <Icon name="check" /> : n}</span>
        <span {...sx('adm-step-t', adm.stepText)}>
          <b {...sx(null, adm.stepTitle)}>{title}</b>
          <span {...sx(null, adm.stepHint, done && adm.stepHintDone)}>{hint}</span>
        </span>
        <Icon name="chevronRight" {...sx(null, adm.chev)} />
      </summary>
      <div {...sx(null, adm.stepBody)}>{children}</div>
    </details>
  )
}
