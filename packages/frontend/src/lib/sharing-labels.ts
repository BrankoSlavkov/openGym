// The labels for each sharing and token category and level.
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
