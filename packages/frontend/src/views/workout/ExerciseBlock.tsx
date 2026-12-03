import { useEffect, useId, useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { filmSetSheet } from '../../components/SetVideo.tsx'
import { hasWorkoutMedia } from '../../components/WorkoutThumb.tsx'
import ExerciseInfo from './ExerciseInfo.tsx'
import ExerciseHeader from './ExerciseHeader.tsx'
import SetsCard from './SetsCard.tsx'
import { setMenu } from './set-menu.ts'
import { openExerciseMenu } from './exercise-menu.ts'
import { buildBlockCtx } from './block-build.ts'
import type { ExerciseBlockProps } from './block-ctx.ts'

/* ---------- one exercise block (reps: weight×reps · time: a held duration · cardio: duration+speed) ---------- */
// `compact` shrinks the block for a superset member; `dense` (compact view) goes further and
// drops everything that is not a set you are logging — media, tag chips, the note lines, the
// "last time" recap and the progression line — leaving the name, the ⋯ menu, the one-line plan
// the rows are measured against, and the sets.
// Nothing dropped is lost: it is all still on the ⋯ menu, or one ⋮ switch back to list/cards.
// What the block reads is worked out in block-build.ts, shared with ExerciseBlock.solid.tsx.
export default function ExerciseBlock(props: ExerciseBlockProps) {
  const { entryIdx, dense } = props
  const live = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const working = useUI((s) => s.work)
  const restEnds = useUI((s) => s.timer?.endsAt)
  const swipeHint = useUI((s) => (s.swipeHint?.idx === entryIdx ? s.swipeHint : null))
  const setFlash = useUI((s) => (s.setFlash?.idx === entryIdx ? s.setFlash : null))
  const optsId = useId()
  // The set whose form video plays under its row (SetVideo.tsx), by index; one at a time.
  const [videoAt, setVideoAt] = useState<number | null>(null)
  // Rows are keyed by index: one added or removed above would put the player under another set.
  const rowCount = live.active?.entries[entryIdx]?.sets?.length
  useEffect(() => {
    setVideoAt(null)
  }, [rowCount])
  const ctx = buildBlockCtx({
    props,
    live,
    update,
    working,
    restEnds,
    swipeHint,
    setFlash,
    optsId,
    videoAt,
    setVideoAt,
    hasWorkoutMedia,
    filmSetSheet,
    openMore: openExerciseMenu,
    openSetMenu: (c, s, i) => setMenu(c)(s, i),
  })
  if (!ctx) return null
  return (
    <>
      <ExerciseHeader ctx={ctx} />
      {/* compact view drops everything from here to the sets card — it is all still on the ⋯ menu
        (note, details, history, bar weight, progression) or is display-only (tags, "last time"). */}
      {!dense && <ExerciseInfo ctx={ctx} />}
      <SetsCard ctx={ctx} />
    </>
  )
}
