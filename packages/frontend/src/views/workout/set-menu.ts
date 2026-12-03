import type { SetRow } from '../../lib/domain-types.ts'
import { setMenuWith } from './set-menu-core.ts'
import { reactSetMenuParts } from './set-sheets.tsx'
import type { BlockCtx } from './block-ctx.ts'

// A set's menu in the React menu sheet; what it holds is set-menu-core.ts.
export function setMenu(ctx: BlockCtx): (s: SetRow, i: number) => void {
  return setMenuWith(ctx, reactSetMenuParts())
}
