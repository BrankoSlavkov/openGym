import { useEffect, useRef, useState } from 'react'
import { fmtNum } from '../../lib/format.ts'
import { EFFORT, capEffort, stepEffort, type EffortKind } from '../../lib/history.ts'
import { toScale, rirOf, EFFORT_PRESETS, effortColor } from '../../lib/effort.ts'
import Icon from '../Icon.tsx'
import { Button, NumberField } from '../ui.tsx'
import { tappable } from '../../lib/use-sheet-keyboard.ts'
import { type CssVars, ui } from './shared/store.ts'

/* ============================ effort quick picker (RIR / RPE) ============================ */
// Rating a set used to mean walking a +/- stepper up the scale — eleven taps to log "5 reps
// left". This is the one-tap replacement: a colour-coded button per preset, plus a free field
// for the value between two presets. Presets are stored in RIR internally; a profile that logs
// RPE sees the same buttons labelled on its own scale (toScale), coloured identically — the
// colour is the effort, not the number, so 0 RIR and 10 RPE are both the "went to failure" end.
interface EffortPickerProps {
  kind: EffortKind
  /** The set's rating on that scale, or null. */
  value?: number | null
  /** The new rating on the same scale, null to clear. */
  onPick: (v: number | null) => void
  close: () => void
  cardio?: boolean
}
function EffortPicker({ kind, value, onPick, close, cardio = false }: EffortPickerProps) {
  // Local mirror so the ticked preset and the exact field track typing live.
  const [v, setV] = useState<number | null>(value ?? null)
  // The exact field used to write through on every change, and onPick concludes the set (issue
  // #64): it ticks the set, beeps and starts the rest. Since stepEffort(kind, null, 1) returns
  // the band's minimum, one tap of + — or typing the `1` of `10` — was a committed rating, fired
  // under the sheet you were still typing into, and on the last set of the last exercise it
  // stacked workoutCompleteSheet on top of the picker. So typing moves the mirror only, and the
  // rating is written once, when the sheet goes away: Done, the backdrop, a swipe or Escape all
  // unmount this. A preset row still commits on the spot, which is what makes it one tap.
  const typed = useRef<number | null>(value ?? null)
  const done = useRef(false)
  const set = (nv: number | null) => {
    typed.current = nv
    setV(nv)
  }
  useEffect(
    () => () => {
      if (done.current) return
      if (typed.current !== (value ?? null)) onPick(typed.current)
    },
    [],
  )
  // `v` is in the profile's own scale (whatever sits on the set: s.rir or s.rpe). Compare in
  // RIR so the tick lands on the right preset on either scale, and so a typed RPE colours the
  // same as the RIR it equals.
  const curRir = rirOf(kind === 'rpe' ? { rpe: v ?? undefined } : { rir: v ?? undefined })
  const curColor = effortColor(curRir)
  const commit = (nv: number | null) => {
    done.current = true
    close()
    onPick(nv)
  }
  const pick = (rir: number) => commit(toScale(kind, rir))
  const hd = EFFORT[kind].hd
  // Same list the ⋯ menus use: a tinted square with the value where the icon goes, the sentence
  // as the row title, a tick on the current one. The exact field is the app's own stepper,
  // tinted like the logged cell in the set row, so the sheet and the row read as one thing.
  return (
    <>
      <h3 style={{ marginBottom: 2 }}>{cardio ? 'How hard did that feel?' : 'How hard was that set?'}</h3>
      <div className="muted small" style={{ marginBottom: 10 }}>
        {cardio
          ? `Tap how it felt, or type an exact ${hd}.`
          : `Tap how many reps you had left, or type an exact ${hd}.`}
      </div>
      <div className="list menu-list effpick">
        {EFFORT_PRESETS.map((p) => {
          const label = fmtNum(toScale(kind, p.rir) ?? 0) + (p.tail ? '+' : '')
          const on = curRir != null && curRir === p.rir
          const tint: CssVars = { '--bc': p.color }
          return (
            <div
              key={p.rir}
              className={'item menu-item' + (on ? ' on' : '')}
              style={tint}
              {...tappable(() => pick(p.rir))}
            >
              <span className="lrow-i effpick-n">{label}</span>
              <div className="grow">
                <div className="tt">{cardio ? p.cardioFeel : p.feel}</div>
              </div>
              <span className={'menu-on' + (on ? ' is-on' : '')}>
                <Icon name="check" />
              </span>
            </div>
          )
        })}
        <div className="item menu-item effpick-free">
          <div className="grow">
            <div className="tt">{`Exact ${hd}`}</div>
          </div>
          <div
            className="stp effcell-stp"
            style={
              curColor
                ? { color: curColor, background: `color-mix(in srgb, ${curColor} 20%, var(--surface-2))` }
                : undefined
            }
          >
            <button aria-label="Decrease" onClick={() => set(stepEffort(kind, v, -1))}>
              <Icon name="minus" />
            </button>
            <span className="val">
              <NumberField
                decimal
                nullable
                value={v ?? ''}
                placeholder="–"
                onChange={(nv) => set(capEffort(kind, nv))}
              />
            </span>
            <button aria-label="Increase" onClick={() => set(stepEffort(kind, v, 1))}>
              <Icon name="plus" />
            </button>
          </div>
        </div>
      </div>
      {v != null && (
        <>
          <div style={{ height: 10 }} />
          {/* Only after the exact field has moved the value off what is stored: the preset rows
          close themselves, so this row exists for the one path that does not. */}
          {v !== (value ?? null) && (
            <Button icon="check" onClick={() => commit(v)}>
              Done
            </Button>
          )}
          <Button variant="ghost" className="dim" icon="xmark" onClick={() => commit(null)}>
            Clear rating
          </Button>
        </>
      )}
      <div style={{ height: 4 }} />
    </>
  )
}
// kind is 'rir' | 'rpe'; value is the set's current rating on that scale (or null); onPick
// receives the new value on that same scale (null to clear). The caller stores it exactly as
// weight/reps are stored — a null drops the key rather than writing a zero. `cardio` words the
// presets for a run or a ride (the caller passes 'rpe' then: reps in reserve mean nothing there).
export const effortPickerSheet = (
  kind: EffortKind,
  value: number | null | undefined,
  onPick: (v: number | null) => void,
  { cardio = false }: { cardio?: boolean } = {},
) => ui().openSheet((close) => <EffortPicker kind={kind} value={value} onPick={onPick} close={close} cardio={cardio} />)
