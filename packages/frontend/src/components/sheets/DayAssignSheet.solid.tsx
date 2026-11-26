/** @jsxImportSource @solidjs/web */
// Plan → Schedule → a weekday. One sheet for the whole day: tap routines to put them on it or
// take them off (two or more make a combined day, docs/dev/COMBINE_ROUTINES.md), in the order
// tapped, which is the order the session runs them; "Rest day" clears it. The sheet stays open
// for a second pick, so "Done" closes it. The weekday never stores [] (the key goes instead).
// (migration-plan.md, B1; was DayAssignSheet.tsx.)
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { withDayApart } from '../../lib/day-sessions.ts'
import { exCount, DAYN } from '../../lib/format.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { tappable } from '../../solid/tappable.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import Segmented from '../ui/Segmented.solid.tsx'
import { update } from './shared/store.ts'

function DayAssign(props: { day: number; close: () => void }) {
  const week = useStore.select((s) => s.S.week)
  const routines = useStore.select((s) => s.S.routines)
  const apart = useStore.select((s) => s.S.weekApart?.[props.day] === true)
  const cur = createMemo(() => [week()[props.day] || []].flat())
  const toggle = (id: string) =>
    update((s) => {
      const ids = [s.week[props.day] || []].flat()
      const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
      if (next.length) s.week[props.day] = next
      else delete s.week[props.day]
    })
  const rest = () => {
    update((s) => {
      delete s.week[props.day]
    })
    props.close()
  }
  return (
    <>
      <h3 style={{ 'margin-bottom': '2px' }}>{DAYN[props.day]}</h3>
      <div class="muted small" style={{ 'margin-bottom': '10px' }}>
        Pick one routine, or more to train them together.
      </div>
      <div class="list menu-list">
        <div class="item menu-item" {...tappable(rest)}>
          <span class="lrow-i" style={{ background: 'var(--surface-3)' }}>
            <Icon name="moon" />
          </span>
          <div class="grow">
            <div class="tt">Rest day</div>
          </div>
          <span class={['menu-on', { 'is-on': !cur().length }]}>
            <Icon name="check" />
          </span>
        </div>
        <For each={routines()}>
          {(r) => (
            <div
              class="item menu-item"
              aria-pressed={cur().includes(r.id) ? 'true' : 'false'}
              {...tappable(() => toggle(r.id))}
            >
              <span class="lrow-i">
                <Icon name={glyphOf(r.emoji)} />
              </span>
              <div class="grow">
                <div class="tt">{r.name}</div>
                <div class="ss">{exCount(r.ex.length)}</div>
              </div>
              <span class={['menu-on', { 'is-on': cur().includes(r.id) }]}>
                <Icon name="check" />
              </span>
            </div>
          )}
        </For>
      </div>
      {/* Two or more on one day (#908): one combined session, or each its own session with its own
        Start on Home (a run in the morning, the ankle work at night). */}
      <Show when={cur().length > 1}>
        <div style={{ 'margin-top': '14px' }}>
          <div class="small muted" style={{ 'margin-bottom': '6px' }}>
            Train them
          </div>
          <Segmented
            value={apart() ? 'apart' : 'together'}
            onChange={(v) =>
              update((s) => {
                s.weekApart = withDayApart(s.weekApart, props.day, v === 'apart')
              })
            }
            options={[
              { value: 'together', label: 'Together' },
              { value: 'apart', label: 'Separately' },
            ]}
          />
          <div class="small dim" style={{ 'margin-top': '6px' }}>
            {apart() ? 'Each one is its own workout, with its own Start on Home.' : 'One workout, one after the other.'}
          </div>
        </div>
      </Show>
      <div style={{ height: '12px' }} />
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}

export const dayAssignSheet = (day: number) => openSolidSheet((close) => <DayAssign day={day} close={close} />)
