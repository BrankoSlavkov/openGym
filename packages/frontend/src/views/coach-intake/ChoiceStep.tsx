/** @jsxImportSource @solidjs/web */
// The goal and experience screens of the intake (migration-plan.md, C6; was inline in
// CoachIntake.tsx): a heading and a column of big choices, one of them on.
import { For, Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { ob } from '../../coach.styles.ts'
import Icon from '../../components/Icon.solid.tsx'
import { styles as x } from '../CoachIntake.styles.ts'
import type { ChoiceDef } from './intake-model.ts'

interface ChoiceStepProps {
  eyebrow: string
  title: string
  lead: string
  choices: readonly ChoiceDef[]
  value: string | null
  onPick: (value: string) => void
}

export default function ChoiceStep(props: ChoiceStepProps) {
  return (
    <>
      <div {...sx('ob-eyebrow', ob.eyebrow)}>{props.eyebrow}</div>
      <h1 {...sx(null, x.h)}>{props.title}</h1>
      <p {...sx(null, x.p)}>{props.lead}</p>
      <div {...sx(null, x.choices)}>
        <For each={props.choices}>
          {(c) => {
            const [value, text, icon] = c
            const [title, sub] = text()
            const on = () => props.value === value
            return (
              <button
                {...sx(['ob-choice', on() && 'on'], x.choice, on() && x.choiceOn)}
                onClick={() => props.onPick(value)}
              >
                <Icon name={icon} {...sx(null, x.choiceIcon)} />
                <span {...sx(null, x.choiceText)}>
                  {title}
                  <Show when={sub}>
                    <span {...sx(null, x.choiceSub)}>{sub}</span>
                  </Show>
                </span>
                <Icon name="check" {...sx(null, x.check, on() && x.checkOn)} />
              </button>
            )
          }}
        </For>
      </div>
    </>
  )
}
