/** @jsxImportSource @solidjs/web */
// The set menu and its own sheets in Solid (set-sheets.tsx and set-menu.ts are the React ones; what
// they hold is set-menu-core.ts and set-sheets-core.ts): the Solid menu sheet, and the tag's shape
// drawn in front of its name.
import type { Element as SolidElement } from 'solid-js'
import type { SetRow } from '../../lib/domain-types.ts'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import { durationSheet } from '../../components/DurationWheel.solid.tsx'
import { effortPickerSheet, setNoteSheet, tempoSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { setSheetsWith, type SetMenuParts } from './set-sheets-core.ts'
import { setMenuWith } from './set-menu-core.ts'
import type { BlockCtx } from './block-ctx.ts'

export const solidSetMenuParts: SetMenuParts<SolidElement> = {
  menuSheet,
  tempoSheet,
  durationSheet,
  effortPickerSheet,
  setNoteSheet,
  tagLead: (tag) => (
    <span class="settag big" style={{ '--tag': tag.color }}>
      {tag.shape}
    </span>
  ),
}

export function setSheets(ctx: BlockCtx) {
  return setSheetsWith(ctx, solidSetMenuParts)
}

/** A set's menu (the tap on its number), in the Solid menu sheet. */
export function setMenu(ctx: BlockCtx): (s: SetRow, i: number) => void {
  return setMenuWith(ctx, solidSetMenuParts)
}
