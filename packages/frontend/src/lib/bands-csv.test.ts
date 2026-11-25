import { describe, expect, it } from 'vite-plus/test'
import { workoutsCSV, WORKOUT_COLUMNS } from './export-csv.ts'
import { parseCSV } from './csv.test-util.ts'
import type { AppState } from './domain-types.ts'

// Reddit band colours: the CSV says "Red + Yellow" for a set done with those bands.
const BANDS = [
  { id: 'y', name: 'Yellow', color: '#f2c94c' },
  { id: 'r', name: 'Red', color: '#eb5757' },
]
const S: AppState = {
  unit: 'kg' as const,
  bands: BANDS,
  workouts: [
    {
      id: 'w',
      d: '2026-11-01',
      start: 0,
      end: 0,
      name: 'Pull',
      entries: [
        {
          id: '0005',
          target: { mode: 'reps' as const },
          sets: [
            { w: 0, r: 15, bands: ['r', 'y'], done: true },
            { w: 0, r: 12, done: true },
          ],
        },
      ],
    },
  ],
}

describe('bands in the CSV', () => {
  it('writes the names in a column of their own, blank for a set without', () => {
    const rows = parseCSV(workoutsCSV(S).replace(/^﻿/, ''))
    const col = rows[0].indexOf('bands')
    expect(col).toBe(WORKOUT_COLUMNS.indexOf('bands'))
    expect(rows.slice(1).map((r) => r[col])).toEqual(['Red + Yellow', ''])
  })

})
