// The words for each sharing and token category and level (was in sharing-api.ts, which brings the
// React Query client; migration-plan.md, C5). sharing-api.ts re-exports them.
export const categoryLabel = (id: string): string => {
  const labels: Record<string, string> = {
    metrics: 'Key numbers',
    workouts: 'Workouts',
    plans: 'Plans & routines',
    bodyweight: 'Body weight',
    measurements: 'Body measurements',
    photos: 'Progress photos',
    notes: 'Notes',
  }
  return labels[id] || id
}
export const levelLabel = (level: string): string => {
  const labels: Record<string, string> = {
    off: 'Off',
    view: 'See',
    suggest: 'Suggest',
    apply: 'Change directly',
  }
  return labels[level] || level
}
