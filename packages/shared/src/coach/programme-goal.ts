export const PROGRAMME_GOAL_MAX = 600

export function cleanProgrammeGoal(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, PROGRAMME_GOAL_MAX).trimEnd() : ''
}
