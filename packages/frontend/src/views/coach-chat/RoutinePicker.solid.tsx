/** @jsxImportSource @solidjs/web */
import * as stylex from '@stylexjs/stylex'
import { For } from 'solid-js'
import type { Routine } from '../../lib/domain-types.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { Row } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'

// "Improve which routine?": the sheet behind the chip and the menu row.
export default function RoutinePicker(props: {
  routines: Routine[]
  close: () => void
  askImprove: (r: Routine) => Promise<void>
}) {
  return (
    <div {...stylex.attrs(cc.menu)}>
      <h3>Improve which routine?</h3>
      <div class="sect-b">
        <For
          each={props.routines}
          fallback={<div {...sx(null, cc.empty)}>You don’t have any routines yet. Ask the Coach for a plan first.</div>}
        >
          {(r) => (
            <Row
              icon={glyphOf(r.emoji)}
              iconTint="var(--acc)"
              title={r.name}
              subtitle={
                (r.ex || []).length === 1 ? `${(r.ex || []).length} exercise` : `${(r.ex || []).length} exercises`
              }
              accessory="chevron"
              onClick={() => {
                props.close()
                void props.askImprove(r)
              }}
            />
          )}
        </For>
      </div>
      <div style={{ height: '10px' }} />
    </div>
  )
}
