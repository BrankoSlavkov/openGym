/** @jsxImportSource @solidjs/web */
import { isOn } from '../../lib/modules.ts'
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import type { WeightUnit } from '../../lib/domain-types.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import { formulaOf, FORMULA_NAMES } from '../../lib/onerm.ts'
import { STEPS, profileStep, stepOverrides, applyStepToAll, fmtStepLabel } from '../../lib/weight-step.ts'
import { dailyModeOf, settleAll } from '../../lib/weigh-ins.ts'
import { aboutYouSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import { Section, Row, SelectRow, Switch, Segmented } from '../../components/ui.solid.ts'

// Settings → Units.
export default function UnitsPage() {
  const unit = useStore.select((s) => s.S.unit)
  const volumeBodyweight = useStore.select((s) => s.S.volumeBodyweight)
  const volumeWarmups = useStore.select((s) => s.S.volumeWarmups)
  const wdec = useStore.select((s) => s.S.wdec)
  const speed = useStore.select(({ S }) => speedUnitOf(S))
  const formula = useStore.select(({ S }) => formulaOf(S))
  const daily = useStore.select(({ S }) => dailyModeOf(S))
  const modules = useStore.select((s) => s.S.modules)
  const update = useStore.getState().update
  const { toast } = useUI.getState()
  // Two honest choices on a unit switch (issue #22): convert the numbers, or keep them and only
  // change the label — the old behaviour, still right for someone who logged in lb all along
  // under a kg label. Closing the sheet leaves the unit as it was.
  const { setUnit } = useStore.getState()
  const step = useStore.select(({ S }) => profileStep(S))
  const weightUnit = createMemo(() => (unit() === 'lb' ? 'lb' : 'kg'))
  const changeStep = createMemo(() => {
    const selectedUnit = weightUnit()
    return (v: number) =>
      update((s) => {
        s.wstep = { ...(s.wstep || {}), [selectedUnit]: v > 0 ? v : 0 }
      })
  })
  const routines = useStore.select(({ S }) => S.routines)
  const overrides = createMemo(() => {
    const amount = step()
    return amount ? stepOverrides({ routines: routines() }, amount) : 0
  })
  const switchUnit = (v: WeightUnit) => {
    if (v === unit()) return
    menuSheet({
      title: `Convert to ${v}?`,
      subtitle: `Every stored weight (logged sets, working weights, routine targets, body weight, bar weights) is in ${unit()}. Convert the numbers, or keep them and only change the label?`,
      items: [
        { icon: 'calculator', label: 'Convert the numbers', onClick: () => setUnit(v) },
        {
          icon: 'pencil',
          label: 'Keep the numbers, change the label',
          onClick: () => setUnit(v, { convert: false }),
        },
      ],
    })
  }
  const applyStep = () => {
    const amount = step()
    const n = overrides()
    if (!amount || !n) return
    const label = fmtStepLabel(amount, unit())
    confirmSheet({
      title: `Use ${label} for every exercise?`,
      message:
        n === 1
          ? `${n} exercise in your routines changes to it. You can still give any of them its own step later.`
          : `${n} exercises in your routines change to it. You can still give any of them its own step later.`,
      confirmText: 'Apply to all',
      onConfirm: () => {
        update((s) => {
          Object.assign(s, applyStepToAll(s))
        })
        toast(n === 1 ? `${n} exercise now steps by ${label}.` : `${n} exercises now step by ${label}.`)
      },
    })
  }
  return (
    <>
      <Section footer="Switching the unit offers to convert every stored weight.">
        <Row icon="scale" iconTint="var(--teal)" title="Weight unit">
          <Segmented
            class="seg-inline"
            options={[
              { value: 'kg', label: 'kg' },
              { value: 'lb', label: 'lb' },
            ]}
            value={unit()}
            onChange={(v) => switchUnit(v)}
          />
        </Row>
        {/* Display only: one decimal reads fine for plate-loadable numbers, two for anyone whose
            per-side figure lands on .25 or .75, or who loads microplates (issue #139). Nothing is
            stored or rounded differently; lib/format.js fmtNum just prints what is already there. */}
        <Row icon="ruler" iconTint="var(--teal)" title="Weight decimals" subtitle="How precisely weights are shown.">
          <Segmented
            class="seg-inline"
            options={[
              { value: 1, label: '0.5' },
              { value: 2, label: '0.25' },
            ]}
            value={wdec() === 2 ? 2 : 1}
            onChange={(v) =>
              update((s) => {
                s.wdec = v
              })
            }
          />
        </Row>
        {/* One step for every exercise (lib/weight-step.js): Automatic is each lift's own default
            (2.5 kg, 5 for the legs). Kept per unit, like the plates. An exercise's own Step still
            wins; "Apply to all exercises" clears those after asking, naming how many change. */}
        <SelectRow
          icon="steps"
          iconTint="var(--teal)"
          title="Weight step"
          sheetTitle="Weight step"
          value={step() ?? 0}
          onChange={changeStep()}
          options={[
            {
              value: 0,
              label: 'Automatic',
              subtitle: 'Each lift steps by its usual amount, a bigger one for legs.',
            },
            ...STEPS[weightUnit()].map((v) => ({ value: v, label: fmtStepLabel(v, unit()) })),
          ]}
        />
        <Show when={overrides() > 0}>
          <Row
            icon="repeat"
            iconTint="var(--teal)"
            title="Apply to all exercises"
            subtitle={
              overrides() === 1
                ? '1 exercise has a step of its own.'
                : `${overrides()} exercises have a step of their own.`
            }
            accessory="chevron"
            onClick={applyStep}
          />
        </Show>
        {/* Cardio speed (Discord "miles per hour"). Unlike the weight unit this converts nothing:
            speeds stay stored in km/h and only what is shown and typed follows it (lib/speed.js).
            Until chosen it follows the weight unit, so a profile in pounds already reads mph. */}
        <Row icon="figureRun" iconTint="var(--teal)" title="Speed unit">
          <Segmented
            class="seg-inline"
            options={[
              { value: 'kmh', label: 'km/h' },
              { value: 'mph', label: 'mph' },
            ]}
            value={speed()}
            onChange={(v) =>
              update((s) => {
                s.speedUnit = v
              })
            }
          />
        </Row>
        {/* Which formula turns a set into an estimated 1RM (Discord, #155): the exercise page,
            the 1RM chart and records all follow it. Formula names are people, not words. */}
        <SelectRow
          icon="chart"
          iconTint="var(--teal)"
          title="1RM formula"
          value={formula()}
          onChange={(v) =>
            update((s) => {
              s.oneRmFormula = v
            })
          }
          options={[
            { value: 'epley', label: 'Epley', subtitle: 'The common one. A bit generous at higher reps.' },
            { value: 'brzycki', label: 'Brzycki', subtitle: 'More conservative above five reps.' },
            { value: 'lombardi', label: 'Lombardi', subtitle: 'Generous, especially at high reps.' },
            { value: 'oconner', label: FORMULA_NAMES.oconner, subtitle: 'The most conservative of the classics.' },
            { value: 'mayhew', label: 'Mayhew' },
            { value: 'wathan', label: 'Wathan' },
            { value: 'lander', label: 'Lander' },
            {
              value: 'weighted',
              label: 'Blend of all',
              subtitle: 'Averages seven formulas and reads your RIR when you log it.',
            },
          ]}
        />
        {/* Gross volume for people comparing with other apps (#719). Off is the app's own rule,
            work sets only; on, every screen that shows a volume counts done warm-ups too
            (lib/history.js sessionVolume). Records and progression never read warm-ups. */}
        <Row
          icon="sunrise"
          iconTint="var(--teal)"
          title="Count warm-ups in volume"
          subtitle="Handy when you compare with another app. Records ignore warm-ups either way."
        >
          <Switch
            aria-label="Count warm-ups in volume"
            checked={volumeWarmups() === true}
            onChange={(v) =>
              update((s) => {
                s.volumeWarmups = v
              })
            }
          />
        </Row>
        {/* #794: a pull-up session otherwise reads 0 kg. On, volume adds the nearest weigh-in times
            the lift's share (lib/bw-load.js); records and progression keep the logged load. */}
        <Row
          icon="scale"
          iconTint="var(--teal)"
          title="Count body weight in bodyweight lifts"
          subtitle="Pull-ups, dips and push-ups add your nearest weigh-in to their volume. Records stay as logged."
        >
          <Switch
            aria-label="Count body weight in bodyweight lifts"
            checked={volumeBodyweight() === true}
            onChange={(v) =>
              update((s) => {
                s.volumeBodyweight = v
              })
            }
          />
        </Row>
        {/* Sex and year of birth, read only by the strength levels (lib/strength-level.js). */}
        <Show when={isOn({ modules: modules() }, 'strength')}>
          <Row
            icon="person"
            iconTint="var(--teal)"
            title="About you"
            subtitle="For your strength levels"
            accessory="chevron"
            onClick={aboutYouSheet}
          />
        </Show>
        {/* #859: a day can hold several weigh-ins. Which one is the day's number for the chart, the
            trend, the goal line, Wrapped and the Coach (lib/weigh-ins.js). Morning is the
            default: it is the weight worth comparing from one day to the next. */}
        <Show when={isOn({ modules: modules() }, 'body')}>
          <SelectRow
            icon="scale"
            iconTint="var(--teal)"
            title="Daily weigh-in value"
            value={daily()}
            onChange={(v) =>
              update((s) => {
                s.bwDaily = v
                settleAll(s, v)
              })
            }
            options={[
              { value: 'first', label: 'Morning (first)', subtitle: 'Before breakfast is the one to compare.' },
              { value: 'avg', label: 'Average', subtitle: 'Every weigh-in of the day counts the same.' },
              { value: 'last', label: 'Last', subtitle: 'The most recent one of the day.' },
            ]}
          />
        </Show>
      </Section>
    </>
  )
}
