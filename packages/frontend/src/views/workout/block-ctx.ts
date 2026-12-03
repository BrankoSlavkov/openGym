import type { UIState } from '../../store/useUI.ts'
import type { AppState, EntryTarget, SetRow } from '../../lib/domain-types.ts'
import type { BlockCallbacks, LiveEntry } from '../workout-block-types.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { exOr } from '../../lib/exercises.ts'
import { lastEntryFor, modeOf } from '../../lib/history.ts'
import { progressionGuidance } from '../../lib/progression-copy.ts'
import { sessionHistory } from '../../lib/backfill.ts'
import { entryDbLoad } from '../../lib/dumbbells.ts'
import { setTrendsFor } from '../../lib/set-trend.ts'
import { recordBaseline, entryRecords, recordHint } from '../../lib/set-records.ts'
import type { Update } from './store-types.ts'
import { blockSay } from './block-say.ts'
import { blockPlates } from './block-plates.ts'
import { blockColumns } from './set-columns.ts'
import { blockEdits } from './block-edits.ts'

// What every part of one exercise block (ExerciseBlock.solid.tsx) reads: the block's props, the state
// as its exercise sees it, the columns, the edits and the names a screen reader hears. Built once
// per render by ExerciseBlock and handed down whole.

export interface ExerciseBlockProps extends BlockCallbacks {
  entryIdx: number
  compact?: boolean
  listed?: boolean
  dense?: boolean
  onPairPrev?: (() => void) | null
  onPairNext?: (() => void) | null
  onSetRowRef?: (setIdx: number, el: HTMLElement | null) => void
}

export type BlockEdits = ReturnType<typeof blockEdits>
export type BlockColumns = ReturnType<typeof blockColumns>
export type BlockPlates = ReturnType<typeof blockPlates>
export type BlockSay = ReturnType<typeof blockSay>

export interface BlockCtx extends ExerciseBlockProps, BlockEdits, BlockColumns, BlockPlates, BlockSay {
  S: AppState
  update: Update
  entry: LiveEntry
  ex: ReturnType<typeof exOr>
  mode: ReturnType<typeof modeOf>
  cardio: boolean
  timed: boolean
  thumb: boolean
  H: ReturnType<typeof sessionHistory>
  last: ReturnType<typeof lastEntryFor>
  meaning: ReturnType<typeof entryDbLoad>
  trends: ReturnType<typeof setTrendsFor> | null
  recBase: ReturnType<typeof recordBaseline> | null
  recs: ReturnType<typeof entryRecords> | null
  hintAt: number
  hint: ReturnType<typeof recordHint> | null
  guidance: ReturnType<typeof progressionGuidance> | null
  cfg: EntryTarget & { id: string }
  wc: ReturnType<typeof workoutControls>
  working: UIState['work']
  restEnds: number | undefined
  swipeHint: UIState['swipeHint']
  setFlash: UIState['setFlash']
  optsId: string
  videoAt: number | null
  setVideoAt: (at: number | null) => void
  videosOn: boolean
  effortOn: boolean
  swipeOn: boolean
  filmSet: (i: number) => void
  openMore: () => void
  openSetMenu: (s: SetRow, i: number) => void
}
