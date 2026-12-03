import type { CSSProperties } from 'react'
import type { WorkoutEntry } from '../lib/domain-types.ts'

import type { ExerciseChip } from '../lib/exercise-chips.ts'
import { useEffect, useRef } from 'react'
import Icon from './Icon.tsx'
import { exerciseChips } from '../lib/exercise-chips.ts'
import { revealChip } from '../lib/use-sheet-keyboard.ts'
import { chipClass, chipLabel, chipNames } from './workout-pieces/workout-chips-core.ts'

// The chip row at the top of a running workout (#323, the "coloured dots" of #163): one numbered
// chip per exercise, a superset as one chip, filled in as far as its work sets are ticked (the fill
// rises and falls with them), so the state reads without the colour too. The current one wears the accent ring. A tap jumps
// there; what "there" means is the view's call (onPick), since Cards, List and Focus each go to
// an exercise differently.
//
// The row has one fixed height whatever happens in it, so ticking a set or typing a weight never
// moves the page under your thumb, and it scrolls sideways on its own (the .chips strip rules in
// index.css), never the page.
// The words are workout-pieces/workout-chips-core.ts, shared with the Solid row (WorkoutChips.solid.tsx).

export default function WorkoutChips({
  entries,
  cur,
  onPick,
}: {
  entries: WorkoutEntry[]
  cur: number
  onPick: (chip: ExerciseChip) => void
}) {
  const strip = useRef<HTMLElement>(null)
  const chips = exerciseChips(entries, cur)
  const curKey = chips.find((c) => c.current)?.key
  // Keep the current chip in view along the strip, as the filter strips do (useRevealActiveChip):
  // after a tap, a swipe to the next card, or the marker moving on. Only the strip scrolls.
  useEffect(() => {
    const el = strip.current
    const chip = el?.querySelector?.('[aria-current]')
    if (chip) revealChip(el, chip)
  }, [curKey, chips.length])
  if (!chips.length) return null
  return (
    <nav ref={strip} className="chips wchips" aria-label="Exercises in this workout">
      {chips.map((c) => {
        const names = chipNames(c, entries)
        const label = chipLabel(c, names)
        return (
          <button
            key={c.key}
            type="button"
            className={chipClass(c)}
            data-unit-key={c.key}
            aria-current={c.current ? 'step' : undefined}
            aria-label={label}
            title={names}
            style={{ '--f': c.fill } as CSSProperties}
            onClick={() => onPick(c)}
          >
            <span>{c.n}</span>
            {c.unit.length > 1 && <Icon name="link" />}
          </button>
        )
      })}
    </nav>
  )
}
