/** @jsxImportSource @solidjs/web */
// The month grid DateField opens (migration-plan.md, B2; the React one is in DateField.tsx, the
// arithmetic in date-field-core.ts): days or, from the title, months; arrow keys, Page Up/Down and
// Home/End move the focused day; "Today" when today is in range.
import { createEffect, createSignal, Show, untrack } from 'solid-js'
import { MONTHS_LONG, todayISO, weekStartOf } from '../../lib/format.ts'
import { useStore } from '../../store/useStore.ts'
import { sx } from '../../solid/sx.ts'
import Button from '../Button.solid.tsx'
import { styles } from '../DateField.styles.ts'
import { clampIso, dayOut, isoOf, keyStep, monthKey, monthOut, startDay } from '../date-field-core.ts'
import DayGrid from './DayGrid.solid.tsx'
import MonthGrid from './MonthGrid.solid.tsx'
import PickerHead from './PickerHead.solid.tsx'

export interface PickerProps {
  value?: string
  min?: string
  max?: string
  label?: string
  onPick: (value: string) => void
  close: () => void
}

export default function DatePicker(props: PickerProps) {
  const ws = useStore.select((s) => weekStartOf(s.S))
  const today = todayISO()
  // The day it opens on, read once: picking a day closes the picker.
  const start = untrack(() => startDay(props.value, today, props.min, props.max))
  const [cur, setCur] = createSignal({ y: +start.slice(0, 4), m: +start.slice(5, 7) - 1 })
  const y = () => cur().y
  const m = () => cur().m
  const [view, setView] = createSignal<'days' | 'months'>('days')
  const [focusIso, setFocusIso] = createSignal(start)
  let grid: HTMLDivElement | undefined
  let moveFocus = true

  // The day that keyboard focus lands on: the picked one, or the 1st (in range) of a month
  // reached with the arrows.
  createEffect(
    () => (view() === 'days' ? focusIso() + '|' + monthKey(y(), m()) : ''),
    (key) => {
      if (!moveFocus || !key) return
      moveFocus = false
      grid?.querySelector<HTMLButtonElement>('[data-iso="' + key.slice(0, 10) + '"]')?.focus()
    },
  )

  const pick = (iso: string) => {
    if (dayOut(iso, props.min, props.max)) return
    props.close()
    props.onPick(iso)
  }
  const showMonth = (yy: number, mm: number) => {
    const d = new Date(yy, mm, 1, 12)
    const ny = d.getFullYear(),
      nm = d.getMonth()
    setCur({ y: ny, m: nm })
    const f = focusIso()
    setFocusIso(clampIso(f.slice(0, 7) === monthKey(ny, nm) ? f : isoOf(ny, nm, 1), props.min, props.max))
  }
  const onKey = (e: KeyboardEvent) => {
    const next = keyStep(e.key, e.shiftKey, focusIso(), ws(), props.min, props.max)
    if (!next) return
    e.preventDefault()
    moveFocus = true
    setFocusIso(next)
    if (next.slice(0, 7) !== monthKey(y(), m())) setCur({ y: +next.slice(0, 4), m: +next.slice(5, 7) - 1 })
  }
  const yearOff = (yy: number, bound: string | undefined, before: boolean) =>
    !!bound && (before ? String(yy) < bound.slice(0, 4) : String(yy) > bound.slice(0, 4))

  return (
    <div class="datep" data-datepicker>
      <Show when={props.label}>
        <div class="small muted datep-label">{props.label}</div>
      </Show>
      <Show
        when={view() === 'months'}
        fallback={
          <>
            <PickerHead
              prevLabel="Previous month"
              nextLabel="Next month"
              onPrev={() => {
                moveFocus = false
                showMonth(y(), m() - 1)
              }}
              onNext={() => {
                moveFocus = false
                showMonth(y(), m() + 1)
              }}
              prevOff={monthOut(y(), m() - 1, props.min, props.max)}
              nextOff={monthOut(y(), m() + 1, props.min, props.max)}
              title={MONTHS_LONG[m()] + ' ' + y()}
              titleLabel="Pick a month"
              onTitle={() => setView('months')}
              days
            />
            <DayGrid
              y={y()}
              m={m()}
              ws={ws()}
              value={props.value}
              today={today}
              focusIso={focusIso()}
              min={props.min}
              max={props.max}
              ref={(el) => (grid = el)}
              onKey={onKey}
              onFocusDay={(iso) => setFocusIso(iso)}
              onPick={pick}
            />
          </>
        }
      >
        <PickerHead
          prevLabel="Previous year"
          nextLabel="Next year"
          onPrev={() => setCur({ y: y() - 1, m: m() })}
          onNext={() => setCur({ y: y() + 1, m: m() })}
          prevOff={yearOff(y() - 1, props.min, true)}
          nextOff={yearOff(y() + 1, props.max, false)}
          title={String(y())}
          titleLabel="Pick a day"
          onTitle={() => {
            moveFocus = true
            setView('days')
          }}
          days={false}
        />
        <MonthGrid
          y={y()}
          m={m()}
          today={today}
          min={props.min}
          max={props.max}
          onPickMonth={(i) => {
            moveFocus = true
            showMonth(y(), i)
            setView('days')
          }}
        />
      </Show>
      <Show when={!dayOut(today, props.min, props.max)}>
        <Button variant="ghost" class={sx('datep-today', styles.datepToday).class} onClick={() => pick(today)}>
          Today
        </Button>
      </Show>
    </div>
  )
}
