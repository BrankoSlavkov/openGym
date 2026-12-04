/* ---------- one exercise block, in Solid ---------- */
// `compact` shrinks the block for a superset member; `dense` (compact view) drops everything that is
// not a set you are logging: media, tag chips, the note lines, the "last time" recap and the
// progression line. Nothing dropped is lost: it is all still on the ⋯ menu.
// What the block reads is worked out in block-build.ts as one memo:
// the parts read it through props, and the rows (keyed by index) keep their elements across edits.
import { createMemo, createSignal, createUniqueId, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { hasWorkoutMedia } from '../../components/WorkoutThumb.tsx'
import {
  barWeightSheet,
  exerciseDetailSheet,
  exerciseHistorySheet,
  exerciseNoteSheet,
  filmSetSheet,
} from '../../components/sheets/sheets-lazy.ts'
import { menuSheet } from '../../components/sheets/MenuSheet.tsx'
import ExerciseInfo from './ExerciseInfo.tsx'
import ExerciseHeader from './ExerciseHeader.tsx'
import SetsCard from './SetsCard.tsx'
import { setMenu } from './set-sheets.tsx'
import { exerciseMenuOptions } from './exercise-menu-core.ts'
import { buildBlockCtx } from './block-build.ts'
import { sameBlockState } from './block-state.ts'
import type { BlockCtx, ExerciseBlockProps } from './block-ctx.ts'

const menuSheets = { exerciseDetailSheet, exerciseNoteSheet, barWeightSheet, exerciseHistorySheet }
const openMore = (ctx: BlockCtx) => menuSheet(exerciseMenuOptions(ctx, menuSheets))

export default function ExerciseBlock(props: ExerciseBlockProps) {
  const profile = useStore.select((s) => s.S)
  const blockState = createMemo(() => ({ profile: profile(), index: props.entryIdx }), {
    equals: (a, b) => a.index === b.index && sameBlockState(a.profile, b.profile, b.index),
  })
  const update = useStore.select((s) => s.update)
  const working = useUI.select((s) => s.work)
  const restEnds = useUI.select((s) => s.timer?.endsAt)
  const hintAll = useUI.select((s) => s.swipeHint)
  const flashAll = useUI.select((s) => s.setFlash)
  const swipeHint = createMemo(() => (hintAll()?.idx === props.entryIdx ? (hintAll() ?? null) : null))
  const setFlash = createMemo(() => (flashAll()?.idx === props.entryIdx ? (flashAll() ?? null) : null))
  const optsId = createUniqueId()
  // The set whose form video plays under its row, by index; one at a time. Rows are keyed by
  // index: one added or removed above would put the player under another set, so the choice
  // holds only while the row count it was made at stays.
  const rowCount = createMemo(() => blockState().profile.active?.entries[props.entryIdx]?.sets?.length)
  const [video, setVideo] = createSignal<{ at: number | null; rows: number | undefined }>({ at: null, rows: undefined })
  const videoAt = createMemo(() => (video().rows === rowCount() ? video().at : null))
  const setVideoAt = (at: number | null) => setVideo({ at, rows: untrack(rowCount) })
  const ctx = createMemo(() =>
    buildBlockCtx({
      props,
      live: blockState().profile,
      update: update(),
      working: working(),
      get restEnds() {
        return restEnds()
      },
      swipeHint: swipeHint(),
      setFlash: setFlash(),
      optsId,
      videoAt: videoAt(),
      setVideoAt,
      hasWorkoutMedia,
      filmSetSheet,
      openMore,
      openSetMenu: (c, s, i) => setMenu(c)(s, i),
    }),
  )
  return (
    <Show when={ctx()}>
      {(c) => (
        <>
          <ExerciseHeader ctx={c()} />
          {/* compact view drops everything from here to the sets card: it is all still on the ⋯
              menu (note, details, history, bar weight, progression) or is display-only. */}
          <Show when={!props.dense}>
            <ExerciseInfo ctx={c()} />
          </Show>
          <SetsCard ctx={c()} />
        </>
      )}
    </Show>
  )
}
