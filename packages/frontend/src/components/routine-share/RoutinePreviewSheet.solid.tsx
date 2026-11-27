/** @jsxImportSource @solidjs/web */
// A friend's routine link that came in (components/routine-share/routine-links.ts): a preview with
// "Add to my routines", which puts it next to the ones already there. In Solid, in the lazy sheet
// chunk (migration-plan.md, C7a; was in RoutineShare.tsx).
import { For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { exerciseNameText, exCount } from '../../lib/format.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { exLine } from '../../lib/history.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import { nav } from '../../lib/nav.ts'
import { importRoutineLink, type readRoutineBundle } from '../../lib/routine-link.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Icon from '../Icon.solid.tsx'
import { Button } from '../ui.solid.ts'

export type ParsedRoutineLink = ReturnType<typeof readRoutineBundle>

function RoutinePreview(props: { parsed: ParsedRoutineLink; close: () => void }) {
  const speedUnit = useStore.select((s) => speedUnitOf(s.S))
  const parsed = props.parsed
  const r = parsed.routines[0]
  const custom = new Map((parsed.customEx || []).map((c) => [c.id, c]))
  // A friend's own exercise reads exactly as they typed it ("am Turm"); catalogue names arrive
  // cased from exerciseNameText, so the row needs no capitalize of its own (1.4.5 UX round, P10).
  const nameOf = (id: string) => {
    const own = custom.get(id)
    return own ? own.n || id : exerciseNameText(EXIDX[id] || { id, n: id })
  }
  const add = () => {
    let id: string | undefined
    useStore.getState().update((s) => {
      id = importRoutineLink(s, parsed)
    })
    props.close()
    useUI.getState().toast('Added to your routines')
    if (id) nav('/plan/r/' + id)
  }
  return (
    <>
      <h3>{r.name || 'Shared routine'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        {parsed.from ? `From ${parsed.from}` + ' · ' : ''}
        {exCount(r.ex.length)}
      </div>
      <div class="list" style={{ 'margin-bottom': '12px' }}>
        <For each={r.ex} keyed={false}>
          {(e, i) => (
            <div class="item">
              <div class="grow">
                <div class="tt">
                  {nameOf(e().id)}
                  <Show when={e().sg && r.ex[i + 1]?.sg === e().sg}>
                    <Icon
                      name="link"
                      style={{ 'font-size': 'var(--fs-caption)', 'margin-inline-start': '6px', opacity: 0.6 }}
                    />
                  </Show>
                </div>
                <div class="ss">{exLine(e(), parsed.unit, speedUnit())}</div>
              </div>
            </div>
          )}
        </For>
      </div>
      <Show when={parsed.dropped > 0}>
        <div class="small" style={{ color: 'var(--gold-ink)', 'margin-bottom': '12px', 'line-height': 1.4 }}>
          {parsed.dropped === 1
            ? `${parsed.dropped} exercise in the file isn’t in your library and was left out.`
            : `${parsed.dropped} exercises in the file aren’t in your library and were left out.`}
        </div>
      </Show>
      <div class="dim small" style={{ 'margin-bottom': '14px', 'line-height': 1.4 }}>
        Added as a new routine. Nothing you already have is touched.
      </div>
      <Button variant="primary" icon="plus" onClick={add}>
        Add to my routines
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}

/** The preview of a friend's routine from a link (routine-links.ts openRoutinePayload). */
export const routinePreviewSheet = (parsed: ParsedRoutineLink) =>
  openSolidSheet((close) => <RoutinePreview parsed={parsed} close={close} />)
