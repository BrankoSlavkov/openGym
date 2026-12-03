// A tap on a chip at the top of the workout (#323). Cards and Focus show one unit, so the chip makes
// it the one on screen: the marker moves because you asked it to, never on its own. The list
// already shows every unit, so there the chip scrolls to it and lights up, and "Current" stays where
// it was, the same as scrolling there by hand; the frame wait is the one opening the list uses.
import type { ExerciseChip } from '../../lib/exercise-chips.ts'
import type { Box } from './box.ts'
import type { unitScroller } from './scroll-to-unit.ts'
import type { Update } from './store-types.ts'

export interface PickChipCtx {
  listMode: boolean
  cur: number
  collapsed: ReadonlySet<string>
  setVisibleExercise: (idx: number) => void
  setUnitOpen: (key: string, open: boolean) => void
  scrollToUnit: ReturnType<typeof unitScroller>
  listRef: Box<HTMLElement | null>
  update: Update
}

export function pickChip(ctx: PickChipCtx, chip: ExerciseChip): void {
  const first = chip.unit[0]
  if (first === undefined) return
  if (ctx.listMode) {
    ctx.setVisibleExercise(first)
    // A folded unit opens as you jump to it: you tapped it to see it.
    if (ctx.collapsed.has(chip.key)) ctx.setUnitOpen(chip.key, true)
    const go = () => ctx.scrollToUnit(ctx.listRef.current?.querySelector(`.wl-unit[data-unit-key="${chip.key}"]`), true)
    if (window.requestAnimationFrame) window.requestAnimationFrame(go)
    else window.setTimeout(go, 0)
    return
  }
  if (chip.unit.includes(ctx.cur)) return
  ctx.update((s) => {
    if (s.active) s.active.cur = first
  })
}
