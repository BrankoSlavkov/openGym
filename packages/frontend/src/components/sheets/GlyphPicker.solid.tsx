/** @jsxImportSource @solidjs/web */
/* ============================ glyph picker (Solid) ============================ */
// Grouped by what the glyph means for a training day, so picking one is a scan of four short rows
// rather than a hunt through twenty loose icons. (migration-plan.md, S8; was GlyphPicker.tsx.)
import { For } from 'solid-js'
import { glyphOf, GLYPH_GROUPS } from '../../lib/glyphs.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Icon from '../Icon.solid.tsx'

export const glyphPicker = (current: string | null | undefined, onPick: (glyph: string) => void) => {
  const cur = glyphOf(current)
  return openSolidSheet((close) => (
    <>
      <h3>Pick an icon</h3>
      <For each={GLYPH_GROUPS}>
        {(g) => (
          <div style={{ 'margin-bottom': '14px' }}>
            <div class="sect-t" style={{ padding: '0 2px 7px' }}>
              {g.key}
            </div>
            <div class="glyph-grid">
              <For each={g.items}>
                {(n) => (
                  <button
                    class={{ 'glyph-cell': true, on: n === cur }}
                    onClick={() => {
                      close()
                      onPick(n)
                    }}
                    aria-label={n}
                  >
                    <Icon name={n} />
                  </button>
                )}
              </For>
            </div>
          </div>
        )}
      </For>
      <div style={{ height: '4px' }} />
    </>
  ))
}
