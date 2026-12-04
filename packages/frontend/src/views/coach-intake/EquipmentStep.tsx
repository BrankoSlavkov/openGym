/** @jsxImportSource @solidjs/web */
// The equipment screen of the intake (migration-plan.md, C6; was inline in CoachIntake.tsx): the
// library's own equipment, most common first, as chips.
import { For } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { ob } from '../../coach.styles.ts'
import { styles as x } from '../CoachIntake.styles.ts'
import { EQUIPMENT, withEquipment, type Answers } from './intake-model.ts'

export default function EquipmentStep(props: { p: Answers; set: (patch: Partial<Answers>) => void }) {
  return (
    <>
      <div {...sx('ob-eyebrow', ob.eyebrow)}>Equipment</div>
      <h1 {...sx(null, x.h)}>What can you train with?</h1>
      <p {...sx(null, x.p)}>
        Pick everything you have access to. Leave it empty and the Coach will use the whole library.
      </p>
      <div {...sx('ob-chips', x.chips)}>
        <For each={EQUIPMENT}>
          {(e) => {
            const on = () => props.p.equipment.includes(e)
            return (
              <button
                {...sx(['chip', on() && 'on'], x.chip, on() && x.chipOn)}
                onClick={() => props.set(withEquipment(props.p, e))}
              >
                {e}
              </button>
            )
          }}
        </For>
      </div>
    </>
  )
}
