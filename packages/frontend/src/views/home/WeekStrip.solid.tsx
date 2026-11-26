/** @jsxImportSource @solidjs/web */
// Home's week strip (migration-plan.md, C1): the shown week with arrows to the weeks around it, and
// one tappable day each that opens its day sheet. The dot says how the day went or what is planned.
import { createMemo, createSignal, For } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { DAYS, todayISO } from '../../lib/format.ts'
import { tappable } from '../../solid/tappable.ts'
import Icon from '../../components/Icon.solid.tsx'
import { dayOverrideSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { weekStrip } from './home-today.ts'

const arrow = { width: '30px', height: '30px', 'font-size': 'var(--fs-subhead)' }

export default function WeekStrip() {
  const S = useStore.select((s) => s.S)
  const [offset, setOffset] = createSignal(0)
  const week = createMemo(() => weekStrip(S(), offset()))
  return (
    <>
      <div class="row between" style={{ 'margin-bottom': '8px' }}>
        <button class="iconbtn" style={arrow} onClick={() => setOffset((w) => w - 1)} aria-label="Previous week">
          <Icon name="chevronLeft" />
        </button>
        <div class="small muted" style={{ 'font-weight': 500 }}>
          {week().label}
        </div>
        <button class="iconbtn" style={arrow} onClick={() => setOffset((w) => w + 1)} aria-label="Next week">
          <Icon name="chevronRight" />
        </button>
      </div>
      <div class="week">
        <For each={week().days} keyed={false}>
          {(day) => (
            <div
              class={'wday' + (day().iso === todayISO() ? ' today' : '')}
              {...tappable(() => dayOverrideSheet(day().iso))}
            >
              <div class="lbl">{DAYS[day().weekday]}</div>
              <div class="num">{day().date}</div>
              <div class={'dot' + day().dot} />
            </div>
          )}
        </For>
      </div>
    </>
  )
}
