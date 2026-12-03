// A running session and the callbacks the workout screen hands each block, for the tests of the
// exercise block's parts (migration-plan.md, E3a). The set callbacks write the store as the screen's
// do, so a tap can be read back from the profile; the rest are spies.
import { vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import type { ActiveEntry, AppState, SetRow } from '../../lib/domain-types.ts'
import type { BlockCallbacks } from '../workout-block-types.ts'

export function seedSession(entries: ActiveEntry[], patch: Partial<AppState> = {}) {
  const S: ProfileState = {
    ...structuredClone(DEF),
    ...(patch as Partial<ProfileState>),
    active: { id: 'block-test', name: 'Test', d: '2026-12-03', start: 1, cur: 0, entries: structuredClone(entries) },
  }
  useStore.setState({ S, user: null })
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null, swipeHint: null, setFlash: null })
}

/** The session's row, as stored. */
export const rowAt = (idx: number, i: number): SetRow | undefined =>
  useStore.getState().S.active?.entries[idx]?.sets?.[i]

function mutRow(idx: number, i: number, fn: (row: SetRow) => SetRow) {
  useStore.getState().update((s) => {
    const sets = s.active?.entries[idx]?.sets
    const row = sets?.[i]
    if (sets && row) sets[i] = fn(row)
  })
}

export function blockCallbacks(idx = 0): BlockCallbacks {
  return {
    editing: false,
    busy: false,
    onSwap: vi.fn(),
    onSwapBackup: vi.fn(),
    onMoveUp: vi.fn(),
    onMoveDown: vi.fn(),
    canMoveUp: false,
    canMoveDown: true,
    onRemoveExercise: vi.fn(),
    onToggle: vi.fn((i: number) => mutRow(idx, i, (row) => ({ ...row, done: !row.done }))),
    onToggleSide: vi.fn((i: number, side: 'L' | 'R') =>
      mutRow(idx, i, (row) => {
        const sides = row.sides
        if (!sides) return row
        return { ...row, sides: { ...sides, [side]: { ...sides[side], done: !sides[side].done } } }
      }),
    ),
    onField: vi.fn((i: number, f, v) => mutRow(idx, i, (row) => ({ ...row, [f]: v ?? undefined }))),
    onMutateSet: vi.fn((i: number, fn: (row: SetRow) => SetRow) => mutRow(idx, i, fn)),
    onAddSet: vi.fn(),
    onRemoveSet: vi.fn(),
    onAddWarmup: vi.fn(),
    onKeepWarmups: null,
    onAskCoach: null,
    onRemoveSetAt: vi.fn(),
    onCopySetAt: vi.fn(),
    onStartTimed: vi.fn(),
    onProgressionSettings: vi.fn(),
    onRest: vi.fn(),
    onNoProg: vi.fn(),
    routineUpdate: null,
  }
}
