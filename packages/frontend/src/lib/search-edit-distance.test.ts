import { describe, expect, it } from 'vite-plus/test'
import { searchEditDistance } from './search-edit-distance.ts'

describe('searchEditDistance', () => {
  it.each([
    ['bench', 'bench', 0],
    ['press', 'presh', 1],
    ['bnech', 'bench', 1],
    ['dumbel', 'dumbbell', 2],
    ['bench', 'be', 3],
    ['abc', 'cba', 2],
    ['ac', 'cba', 3], // overlapping edits cannot reuse a character
    ['', 'press', 5],
  ] as const)('measures %s against %s within the typo budget', (a, b, expected) => {
    for (const budget of [0, 1, 2, 3]) {
      expect(searchEditDistance(a, b, budget)).toBe(Math.min(expected, budget + 1))
      expect(searchEditDistance(b, a, budget)).toBe(Math.min(expected, budget + 1))
    }
  })
})
