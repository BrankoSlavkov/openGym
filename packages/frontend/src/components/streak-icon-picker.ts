import type { keyFor } from '../lib/streak-icons.ts'

export type StreakKind = Parameters<typeof keyFor>[0]
export const streakIconTitle = (kind: StreakKind) => (kind === 'freeze' ? 'Streak freeze' : 'Streak flame')

type Choice = { k: string; v: string; c?: string } | null
/** iconChoice builds a new object on every read; the same pick is the same choice. */
export const sameChoice = (a: Choice, b: Choice) => a === b || (!!a && !!b && a.k === b.k && a.v === b.v && a.c === b.c)
