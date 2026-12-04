/** @jsxImportSource @solidjs/web */
// The last screen of the intake (migration-plan.md, C6; was inline in CoachIntake.tsx): exercises
// loved and avoided, and anything else, all optional.
import { For } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { ob } from '../../coach.styles.ts'
import { TextArea } from '../../components/ui.solid.ts'
import { styles as x } from '../CoachIntake.styles.ts'
import type { Answers } from './intake-model.ts'

type Field = 'likes' | 'dislikes' | 'notes'
const FIELDS: readonly { key: Field; label: string; rows: number; max: number; hint: string; top: string }[] = [
  {
    key: 'likes',
    label: 'Exercises you love',
    rows: 2,
    max: 300,
    hint: 'e.g. “deadlifts, anything with a kettlebell”',
    top: '0px',
  },
  {
    key: 'dislikes',
    label: 'Exercises you would rather not',
    rows: 2,
    max: 300,
    hint: 'e.g. “I hate lunges”',
    top: '4px',
  },
  {
    key: 'notes',
    label: 'Anything you want the Coach to know',
    rows: 3,
    max: 600,
    hint: 'e.g. “I want visible arms progress by spring”',
    top: '4px',
  },
]

export default function ExtrasStep(props: { p: Answers; set: (patch: Partial<Answers>) => void }) {
  return (
    <>
      <div {...sx('ob-eyebrow', ob.eyebrow)}>Almost there</div>
      <h1 {...sx(null, x.h)}>Anything else?</h1>
      <p {...sx(null, x.p)}>All optional. The more the Coach knows, the less it guesses.</p>
      <For each={FIELDS}>
        {(f) => (
          <>
            <div {...sx('ob-sub', x.sub)} style={{ 'margin-top': f.top }}>
              {f.label}
            </div>
            <div {...sx('ob-field', x.field)}>
              <TextArea
                {...sx(null, x.input)}
                rows={f.rows}
                maxlength={f.max}
                value={props.p[f.key]}
                onInput={(e) => props.set({ [f.key]: e.currentTarget.value })}
                placeholder={f.hint}
              />
            </div>
          </>
        )}
      </For>
    </>
  )
}
