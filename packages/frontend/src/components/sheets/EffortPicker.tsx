/** @jsxImportSource @solidjs/web */
/* ============================ effort quick picker (RIR / RPE, Solid) ============================ */
// migration-plan.md B6 (was EffortPicker.tsx). Rating a set used to mean walking a +/- stepper up
// the scale. This is the one-tap replacement: a colour-coded row per preset, plus a free field for
// the value between two presets. Presets are stored in RIR; a profile that logs RPE sees the same
// rows labelled on its own scale (toScale), coloured identically: the colour is the effort.
import { createMemo, createSignal, For, onCleanup, Show, untrack } from 'solid-js'
import { fmtNum } from '../../lib/format.ts'
import { EFFORT, capEffort, stepEffort, type EffortKind } from '../../lib/history.ts'
import { toScale, rirOf, EFFORT_PRESETS, effortColor } from '../../lib/effort.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { tappable } from '../../solid/tappable.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import NumberField from '../ui/NumberField.solid.tsx'

interface EffortPickerProps {
  kind: EffortKind
  /** The set's rating on that scale, or null. */
  value?: number | null
  /** The new rating on the same scale, null to clear. */
  onPick: (v: number | null) => void
  close: () => void
  cardio: boolean
}

function EffortPicker(props: EffortPickerProps) {
  const { kind, cardio } = untrack(() => ({ kind: props.kind, cardio: props.cardio }))
  const stored = untrack(() => props.value ?? null)
  // Local mirror so the ticked preset and the exact field track typing live.
  const [v, setV] = createSignal<number | null>(stored)
  // Typing moves the mirror only (issue #64: onPick concludes the set, so writing through on every
  // keystroke committed half-typed ratings). The rating is written once, when the sheet goes away:
  // Done, the backdrop, a swipe or Escape all dispose this. A preset row commits on the spot.
  let typed = stored
  let done = false
  const set = (nv: number | null) => {
    typed = nv
    setV(nv)
  }
  onCleanup(() => {
    if (done) return
    if (typed !== stored) props.onPick(typed)
  })
  // `v` is on the profile's own scale; compare in RIR so the tick lands on the right preset on
  // either scale, and a typed RPE colours the same as the RIR it equals.
  const curRir = createMemo(() => {
    const x = v() ?? undefined
    return rirOf(kind === 'rpe' ? { rpe: x } : { rir: x })
  })
  const curColor = createMemo(() => effortColor(curRir()))
  const commit = (nv: number | null) => {
    done = true
    props.close()
    props.onPick(nv)
  }
  const hd = EFFORT[kind].hd
  return (
    <>
      <h3 style={{ 'margin-bottom': '2px' }}>{cardio ? 'How hard did that feel?' : 'How hard was that set?'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '10px' }}>
        {cardio
          ? `Tap how it felt, or type an exact ${hd}.`
          : `Tap how many reps you had left, or type an exact ${hd}.`}
      </div>
      <div class="list menu-list effpick">
        <For each={EFFORT_PRESETS}>
          {(p) => {
            const on = () => curRir() != null && curRir() === p.rir
            return (
              <div
                class={['item menu-item', { on: on() }]}
                style={{ '--bc': p.color }}
                {...tappable(() => commit(toScale(kind, p.rir)))}
              >
                <span class="lrow-i effpick-n">{fmtNum(toScale(kind, p.rir) ?? 0) + (p.tail ? '+' : '')}</span>
                <div class="grow">
                  <div class="tt">{cardio ? p.cardioFeel : p.feel}</div>
                </div>
                <span class={['menu-on', { 'is-on': on() }]}>
                  <Icon name="check" />
                </span>
              </div>
            )
          }}
        </For>
        <div class="item menu-item effpick-free">
          <div class="grow">
            <div class="tt">{`Exact ${hd}`}</div>
          </div>
          <div
            class="stp effcell-stp"
            style={(() => {
              const c = curColor()
              return c ? { color: c, background: `color-mix(in srgb, ${c} 20%, var(--surface-2))` } : undefined
            })()}
          >
            <button aria-label="Decrease" onClick={() => set(stepEffort(kind, v(), -1))}>
              <Icon name="minus" />
            </button>
            <span class="val">
              <NumberField
                decimal
                nullable
                value={v() ?? ''}
                placeholder="–"
                onChange={(nv) => set(capEffort(kind, nv))}
              />
            </span>
            <button aria-label="Increase" onClick={() => set(stepEffort(kind, v(), 1))}>
              <Icon name="plus" />
            </button>
          </div>
        </div>
      </div>
      <Show when={v() != null}>
        <div style={{ height: '10px' }} />
        {/* Only after the exact field has moved the value off what is stored: the preset rows
          close themselves, so this row exists for the one path that does not. */}
        <Show when={v() !== stored}>
          <Button icon="check" onClick={() => commit(v())}>
            Done
          </Button>
        </Show>
        <Button variant="ghost" class="dim" icon="xmark" onClick={() => commit(null)}>
          Clear rating
        </Button>
      </Show>
      <div style={{ height: '4px' }} />
    </>
  )
}

// kind is 'rir' | 'rpe'; value is the set's current rating on that scale (or null); onPick receives
// the new value on that same scale (null to clear). `cardio` words the presets for a run or a ride.
export const effortPickerSheet = (
  kind: EffortKind,
  value: number | null | undefined,
  onPick: (v: number | null) => void,
  { cardio = false }: { cardio?: boolean } = {},
) => openSolidSheet((close) => <EffortPicker kind={kind} value={value} onPick={onPick} close={close} cardio={cardio} />)
