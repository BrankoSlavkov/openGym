import { menuSheet, effortPickerSheet, setNoteSheet } from '../../sheets.tsx'
import { tempoSheet } from '../../components/Tempo.tsx'
import { durationSheet } from '../../components/DurationWheel.tsx'
import { setSheetsWith, type SetMenuParts } from './set-sheets-core.ts'
import type { BlockCtx } from './block-ctx.ts'
import type { ReactNode } from 'react'

// The set menu's own sheets (set-menu.ts) in the React menu sheet; what they hold is set-sheets-core.ts.
// Read on each call, so a test that stands in for a sheet module is followed.
export const reactSetMenuParts = (): SetMenuParts<ReactNode> => ({
  menuSheet,
  tempoSheet,
  durationSheet,
  effortPickerSheet,
  setNoteSheet,
  tagLead: (tag) => (
    <span className="settag big" style={{ '--tag': tag.color }}>
      {tag.shape}
    </span>
  ),
})

export function setSheets(ctx: BlockCtx) {
  return setSheetsWith(ctx, reactSetMenuParts())
}
