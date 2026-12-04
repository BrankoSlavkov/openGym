/** @jsxImportSource @solidjs/web */
// "About you": the sex and year of birth the strength levels read (migration-plan.md, D5a; was in
// StrengthLevel.tsx).
import { createMemo, Show } from 'solid-js'
import { sexOf } from '../../lib/strength-level.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { useStore } from '../../store/useStore.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import Stepper from '../Stepper.solid.tsx'
import { styles } from '../StrengthLevel.styles.ts'
import Segmented from '../ui/Segmented.solid.tsx'

const SEXES: { value: '' | 'female' | 'male'; label: string }[] = [
  { value: '', label: 'Not set' },
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
]

function AboutYou() {
  const S = useStore.select((s) => s.S)
  const year = new Date().getFullYear()
  const born = createMemo(() => (Number(S().birthYear) > 0 ? Number(S().birthYear) : null))
  return (
    <>
      <h3>About you</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        Only used to grade your strength levels, on this device. Leave it blank if you like.
      </div>
      <div {...sx('about-lbl', styles.aboutLbl)} id="about-sex">
        Sex
      </div>
      <Segmented
        ariaLabelledby="about-sex"
        options={SEXES}
        value={sexOf(S()) || ''}
        onChange={(v) =>
          useStore.getState().update((s) => {
            if (v) s.sex = v
            else delete s.sex
          })
        }
      />
      <div style={{ height: '16px' }} />
      <div {...sx('about-lbl', styles.aboutLbl)}>Year of birth</div>
      <div class="row" style={{ gap: '8px' }}>
        {/* Unset, the stepper offers a starting year in the placeholder grey, so it does not read
            as a saved 1996 above the words "Not set". */}
        <Stepper
          ariaLabel="Year of birth"
          class={born() ? '' : 'unset'}
          value={born() ?? year - 30}
          step={1}
          min={1920}
          max={year - 10}
          decimal={false}
          onChange={(v) =>
            useStore.getState().update((s) => {
              s.birthYear = Math.round(v)
            })
          }
        />
        <Show when={born()}>
          <Button
            size="sm"
            variant="ghost"
            icon="xmark"
            onClick={() =>
              useStore.getState().update((s) => {
                delete s.birthYear
              })
            }
          >
            Clear
          </Button>
        </Show>
      </div>
      <Show when={!born()}>
        <div class="small dim about-hint">
          <Icon name="info" />
          <span>Not set</span>
        </div>
      </Show>
    </>
  )
}

export const aboutYouSheet = () => openSolidSheet(() => <AboutYou />)
