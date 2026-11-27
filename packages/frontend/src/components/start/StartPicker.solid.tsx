/** @jsxImportSource @solidjs/web */
/* ---------- the start picker (#930) ---------- */
// Which workout to start, straight from the Start button (a long press, or every tap with
// Settings → Workout → Start button → "Lets you pick"), and from Home's "Choose a different
// workout": today's plan on top, every other routine below it (scheduled on another day or on
// none), and a freestyle session last. One tap starts it, or opens its preview.
// (migration-plan.md, B8; was part of StartSheets.tsx.)
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { favRoutinesFirst, isFavRoutine } from '../../lib/routine-favs.ts'
import { exCount, todayISO, DAYN } from '../../lib/format.ts'
import { deriveSessionName } from '../../lib/session-merge.ts'
import { daySessionsStatus } from '../../lib/day-sessions.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { leftoversBefore } from '../../lib/leftovers.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import { Row } from '../ui/list.solid.tsx'
import { leftFrom, leftoversLabel, startWithLeftovers } from './leftovers-start.ts'
import { startFlow } from './start-flow.ts'
import { startOrPreview } from './start-sheets.ts'

type Session = ReturnType<typeof daySessionsStatus>[number]
const nameOf = (s: Session) => deriveSessionName(s.routines.map((r) => r.name))

function StartPicker(props: { close: () => void }) {
  const st = useStore.select((s) => s.S)
  const today = todayISO()
  const sessions = createMemo(() => daySessionsStatus(st(), today).filter((x) => x.routines.length))
  // Starred routines first (lib/routine-favs.ts, #327), each half in Plan's order.
  const others = createMemo(() => {
    const planned = new Set(sessions().flatMap((x) => x.ids))
    return favRoutinesFirst((st().routines || []).filter((r) => !planned.has(r.id)))
  })
  const firstOpen = createMemo(() => sessions().find((x) => !x.done))
  const left = createMemo(() => {
    const open = firstOpen()
    return leftoversBefore(st(), today, open ? open.ids : [])
  })
  const thenLine = () => {
    const open = firstOpen()
    return open ? ' · ' + `then ${nameOf(open)}` : ''
  }
  const go = (ids: readonly string[]) => {
    props.close()
    startOrPreview(ids)
  }
  return (
    <>
      <h3 style={{ 'margin-bottom': '2px' }}>What are we training?</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        {sessions().length
          ? `Today is ${sessions().map(nameOf).join(', ')}. Or pick anything else.`
          : 'Rest day, but no one’s stopping you.'}
      </div>
      <Show when={left()}>
        {(l) => (
          <div class="list menu-list" style={{ 'margin-bottom': '14px' }}>
            <Row
              icon="history"
              iconTint="var(--orange)"
              title={leftoversLabel(l().ex.length)}
              subtitle={leftFrom(l()) + thenLine()}
              accessory="chevron"
              onClick={() => {
                const open = firstOpen()
                props.close()
                startWithLeftovers(l(), open ? open.ids : [])
              }}
            />
          </div>
        )}
      </Show>
      <Show when={sessions().length > 0}>
        <h4 class="sec">Today · {DAYN[new Date(today + 'T12:00:00').getDay()]}</h4>
        <div class="list menu-list start-today" style={{ 'margin-bottom': '14px' }}>
          <For each={sessions()}>
            {(s) => (
              <Row
                icon={s.done ? 'checkCircle' : glyphOf(s.routines[0]?.emoji)}
                iconTint={s.done ? 'var(--green)' : 'var(--acc)'}
                title={nameOf(s)}
                subtitle={
                  s.done ? 'Done today. Again?' : exCount(s.routines.reduce((n, r) => n + (r.ex || []).length, 0))
                }
                accessory="chevron"
                class={!s.done && s === firstOpen() ? 'start-first' : ''}
                onClick={() => go(s.ids)}
              />
            )}
          </For>
        </div>
      </Show>
      <Show when={others().length > 0}>
        <h4 class="sec">{sessions().length ? 'Other routines' : 'Your routines'}</h4>
        <div class="list menu-list" style={{ 'margin-bottom': '14px' }}>
          <For each={others()}>
            {(r) => (
              <Row
                icon={glyphOf(r.emoji)}
                title={
                  <>
                    <Show when={isFavRoutine(r)}>
                      <Icon name="starFill" class="fav-star" />
                    </Show>
                    {r.name}
                  </>
                }
                subtitle={exCount((r.ex || []).length)}
                accessory="chevron"
                onClick={() => go([r.id])}
              />
            )}
          </For>
        </div>
      </Show>
      <div class="list menu-list" style={{ 'margin-bottom': '14px' }}>
        <Row
          icon="shuffle"
          title="Freestyle workout (pick as you go)"
          accessory="chevron"
          onClick={() => {
            props.close()
            startFlow([])
          }}
        />
      </div>
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}

export const startPickerSheet = () => openSolidSheet((close) => <StartPicker close={close} />)
