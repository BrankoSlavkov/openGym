import type { CSSProperties } from 'react'
import { useStore, type StoreState as ProfileStore, type ProfileState } from '../../../store/useStore.ts'
import { useUI } from '../../../store/useUI.ts'
import { isCustomEx, type MissingExercise } from '../../../lib/exercises.ts'
import type { CustomExercise, Exercise } from '../../../lib/domain-types.ts'

/** An exercise as exOr hands it over: the library's, or the stand-in for a missing id. */
export type Ex = Exercise | MissingExercise
/** Inline style with the CSS custom properties a class reads. */
export type CssVars = CSSProperties & { [v: `--${string}`]: string | number }
/** isCustomEx as a guard: one of the user's own exercises. */
export const ownEx = (ex: Ex | null | undefined): ex is CustomExercise => isCustomEx(ex)
export const isMissing = (ex: Ex): ex is MissingExercise => 'missing' in ex && ex.missing === true

export const S = () => useStore.getState().S
export const update = (...a: Parameters<ProfileStore['update']>) => useStore.getState().update(...a)
/** update() that hands back what the producer returned (update runs it synchronously). */
export const updateGet = <T>(mut: (s: ProfileState) => T, push?: boolean): T | undefined => {
  const out: { v?: T } = {}
  update((s) => {
    out.v = mut(s)
  }, push)
  return out.v
}
export const ui = () => useUI.getState()
export const toast = (m: string) => ui().toast(m)
export const snd = () => S().sound
