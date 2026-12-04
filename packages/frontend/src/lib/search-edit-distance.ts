// Restricted Damerau–Levenshtein distance, capped just above the caller's typo budget.
export function searchEditDistance(a: string, b: string, max: number): number {
  const width = b.length + 1
  const over = max + 1
  if (Math.abs(a.length - b.length) > max) return over
  const at = (row: number[], j: number) => row[j] ?? over
  let older = Array<number>(width).fill(over)
  let prev = Array.from({ length: width }, (_, j) => Math.min(j, over))
  let next = Array<number>(width).fill(over)
  for (let i = 1; i <= a.length; i++) {
    // Cells more than max away from the diagonal already need too many insertions/deletions.
    // Set the edges on the reused row so stale cells from two rows ago cannot leak in.
    const first = Math.max(1, i - max)
    const last = Math.min(b.length, i + max)
    next[first - 1] = first === 1 ? i : over
    if (last < b.length) next[last + 1] = over
    let rowMin = i
    for (let j = first; j <= last; j++) {
      let cost = Math.min(at(prev, j) + 1, at(next, j - 1) + 1, at(prev, j - 1) + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cost = Math.min(cost, at(older, j - 2) + 1)
      }
      next[j] = cost
      rowMin = Math.min(rowMin, cost)
    }
    if (rowMin > max) return over
    const reuse = older
    older = prev
    prev = next
    next = reuse
  }
  return Math.min(at(prev, b.length), over)
}
