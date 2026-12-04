/** @jsxImportSource @solidjs/web */
// The limits screen of the intake (migration-plan.md, C6; was inline in CoachIntake.tsx): injuries
// and practical limits, in the person's own words.
import { sx } from '../../solid/sx.ts'
import { ob } from '../../coach.styles.ts'
import { TextArea } from '../../components/ui.solid.ts'
import { styles as x } from '../CoachIntake.styles.ts'
import type { Answers } from './intake-model.ts'

export default function LimitsStep(props: { p: Answers; set: (patch: Partial<Answers>) => void }) {
  return (
    <>
      <div {...sx('ob-eyebrow', ob.eyebrow)}>Limits</div>
      <h1 {...sx(null, x.h)}>Anything to work around?</h1>
      <p {...sx(null, x.p)}>
        Injuries, joints that complain, movements you cannot do, or practical limits like training at 6am in a flat.
      </p>
      <div {...sx('ob-field', x.field)}>
        <TextArea
          {...sx(null, x.input)}
          rows={4}
          maxlength={600}
          value={props.p.limitations}
          onInput={(e) => props.set({ limitations: e.currentTarget.value })}
          placeholder="e.g. “dodgy left shoulder, no barbell overhead press”"
        />
      </div>
      <div {...sx(null, x.note)}>
        If something actually hurts, see a professional. The Coach will program conservatively, but it can’t diagnose
        anything.
      </div>
    </>
  )
}
