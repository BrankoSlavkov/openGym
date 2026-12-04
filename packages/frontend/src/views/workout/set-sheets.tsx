// The set menu, the sheets it opens, and the marker drawn in front of a tag name.
import type { Element as JSXElement } from 'solid-js'
import type { SetRow } from '../../lib/domain-types.ts'
import { menuSheet } from '../../components/sheets/MenuSheet.tsx'
import { durationSheet } from '../../components/DurationWheel.tsx'
import { effortPickerSheet, setNoteSheet, tempoSheet } from '../../components/sheets/sheets-lazy.ts'
import { setSheetsWith, type SetMenuParts } from './set-sheets-core.ts'
import { setMenuWith } from './set-menu-core.ts'
import type { BlockCtx } from './block-ctx.ts'

export const setMenuParts: SetMenuParts<JSXElement> = {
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
  return setSheetsWith(ctx, setMenuParts)
}

/** A set's menu (the tap on its number), in the Solid menu sheet. */
export function setMenu(ctx: BlockCtx): (s: SetRow, i: number) => void {
  return setMenuWith(ctx, setMenuParts)
}
