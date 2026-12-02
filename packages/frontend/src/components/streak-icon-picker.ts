import type { keyFor } from '../lib/streak-icons.ts'

export type StreakKind = Parameters<typeof keyFor>[0]
export const streakIconTitle = (kind: StreakKind) => (kind === 'freeze' ? 'Streak freeze' : 'Streak flame')
