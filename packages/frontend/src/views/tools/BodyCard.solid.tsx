/** @jsxImportSource @solidjs/web */
// Body (Tools): BMI, FFMI and Navy body fat. The height typed here is saved on the profile, since
// nothing else in the app knows it; everything else typed here is not.
import { createMemo, createSignal, Show, untrack, type Accessor } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { fmtNum } from '../../lib/format.ts'
import { LB_PER_KG, bmi, bmiBand, ffmi, navyBodyFat } from '../../lib/calculators.ts'
import { sexOf } from '../../lib/strength-level.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Stepper } from '../../components/ui.solid.ts'
import { componentStyles, styles } from '../Tools.styles.ts'
import SexPicker from './SexPicker.solid.tsx'
import { BMI_LABEL, type LengthUnit, type Sex, type WeightUnit } from './tools-model.ts'
import type { AppState } from '../../lib/domain-types.ts'

/** Tape readings typed here, in cm, over the logged ones. */
type Tape = Partial<Record<'neck' | 'waist' | 'hips', number>>

export default function BodyCard(props: {
  S: Accessor<AppState>
  unit: WeightUnit
  toKg: (v: number) => number
  bwNow: number | null
  lenUnit: LengthUnit
  toCm: (v: number) => number
  fromCm: (v: number) => number
  neck: number | null
  waist: number | null
  hips: number | null
  bodyFat: number | null
}) {
  const [bw, setBw] = createSignal<number | null>(null)
  const [sex, setSex] = createSignal<Sex>(untrack(() => sexOf(props.S()) || 'male'))
  const [tape, setTape] = createSignal<Tape>({})
  const [bf, setBf] = createSignal<number | null>(null)
  const body = () => bw() ?? props.bwNow ?? 0
  const h = createMemo(() => {
    const v = Number(props.S().heightCm)
    return v > 0 ? v : 0
  })
  const n = () => tape().neck ?? props.neck ?? 0
  const w = () => tape().waist ?? props.waist ?? 0
  const hp = () => tape().hips ?? props.hips ?? 0
  const navy = createMemo(() => navyBodyFat({ sex: sex(), heightCm: h(), neckCm: n(), waistCm: w(), hipCm: hp() }))
  const fat = () => bf() ?? props.bodyFat ?? navy() ?? 0
  const b = createMemo(() => bmi(props.toKg(body()), h()))
  // No body fat known, no FFMI: at 0 % it would read the whole body weight as lean.
  const f = createMemo(() => (fat() > 0 ? ffmi(props.toKg(body()), h(), fat()) : null))
  const lean = () => {
    const v = f()
    return v ? (props.unit === 'lb' ? v.lean * LB_PER_KG : v.lean) : 0
  }
  const step = () => (props.lenUnit === 'in' ? 0.5 : 1)
  const setLen = (key: keyof Tape) => (v: number) => setTape((t0) => ({ ...t0, [key]: props.toCm(v) }))
  const setHeight = (v: number) => {
    const cm = Math.round(props.toCm(v) * 10) / 10
    useStore.getState().update((s) => {
      if (v > 0) s.heightCm = cm
      else delete s.heightCm
    })
  }
  const len = (v: number) => (v ? props.fromCm(v) : 0)
  return (
    <section class="card tools-card" aria-labelledby="tools-body">
      <h2 id="tools-body" {...sx('tools-h', componentStyles.toolsH)}>
        <Icon name="figureStrength" />
        Body
      </h2>
      <div class="row cfgrow" style={{ 'margin-bottom': '8px' }}>
        <Stepper label={`Height (${props.lenUnit})`} value={len(h())} step={step()} onChange={setHeight} />
        <Stepper label={`Body weight (${props.unit})`} value={body()} step={0.5} onChange={(v) => setBw(v)} />
      </div>
      <Show when={!h()}>
        <div class="small dim" style={{ 'margin-bottom': '8px' }}>
          Add your height once and every body number below fills in. It stays on this profile.
        </div>
      </Show>
      <div class="tiles tools-tiles">
        <div class="tile">
          <div class="l">BMI</div>
          <div class="v v-sm">{b() == null ? '–' : fmtNum(b() ?? 0)}</div>
          <Show when={b() != null}>
            <div class="small dim">{BMI_LABEL[bmiBand(b() ?? 0) ?? 'normal']}</div>
          </Show>
        </div>
        <div class="tile">
          <div class="l">FFMI</div>
          <div class="v v-sm">{f() ? fmtNum(f()?.normalized ?? 0) : '–'}</div>
          <Show when={f()} fallback={<div class="small dim">Needs your body fat</div>}>
            <div class="small dim">{`Lean mass ${fmtNum(Math.round(lean() * 10) / 10) + ' ' + props.unit}`}</div>
          </Show>
        </div>
      </div>
      <h3 {...sx('tools-sub', styles.toolsSub)}>Navy body fat</h3>
      <SexPicker value={sex()} onChange={(v) => setSex(v)} />
      <div class="row cfgrow" style={{ margin: '8px 0' }}>
        <Stepper label={`Neck (${props.lenUnit})`} value={len(n())} step={step()} onChange={setLen('neck')} />
        <Stepper label={`Waist (${props.lenUnit})`} value={len(w())} step={step()} onChange={setLen('waist')} />
        <Show when={sex() === 'female'}>
          <Stepper label={`Hips (${props.lenUnit})`} value={len(hp())} step={step()} onChange={setLen('hips')} />
        </Show>
      </div>
      <div {...sx('tools-result', styles.toolsResult)} aria-live="polite">
        <span {...sx('tools-big', styles.toolsBig)}>{navy() == null ? '–' : fmtNum(navy() ?? 0) + ' %'}</span>
        <span class="small dim">
          {navy() == null
            ? 'Needs your height, neck and waist (and hips for women).'
            : 'U.S. Navy tape method. Waist at the navel, neck below the larynx.'}
        </span>
      </div>
      <div class="row cfgrow" style={{ 'margin-top': '8px' }}>
        <Stepper label="Body fat for FFMI (%)" value={fat()} step={0.5} max={60} onChange={(v) => setBf(v)} />
      </div>
    </section>
  )
}
