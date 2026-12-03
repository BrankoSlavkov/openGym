/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The record marks under a set, in Solid (migration-plan.md, E1): the kinds in words (help on an
// assistance machine counts the other way), the near-record hint, and nothing without either.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import type { TestRoot } from '../test-mount.ts'
import { unmountAll } from './sheets/top-sheet.test-util.ts'
import { drawInto } from './workout-pieces/draw.test-util.ts'
import { RecordBadge, RecordHintLine, RecordMark } from './SetRecord.solid.tsx'

const mounted: TestRoot[] = []
afterEach(() => unmountAll(mounted))

describe('the record marks', () => {
  it('says what kind of record a set set', () => {
    const host = drawInto(mounted, () => <RecordMark kinds={['weight', 'e1rm']} />)
    const mark = requiredTestValue(host.querySelector('.setrec'))
    expect(mark.getAttribute('role')).toBe('status')
    expect(mark.textContent).toBe('Record! Heaviest yet · Best e1RM')
    const assisted = drawInto(mounted, () => <RecordMark kinds={['weight']} assisted />)
    expect(assisted.textContent).toBe('Record! Least help yet')
    expect(drawInto(mounted, () => <RecordMark kinds={[]} />).innerHTML).toBe('')
  })

  it('hints how close the next set is, quietly', () => {
    const host = drawInto(mounted, () => <RecordHintLine hint={{ pct: 96, moreReps: 1, record: [] }} />)
    expect(requiredTestValue(host.querySelector('.setrec-hint')).textContent).toBe(
      '1 more rep for a record at this weight · 96% of your best e1RM',
    )
    expect(drawInto(mounted, () => <RecordHintLine hint={null} />).innerHTML).toBe('')
  })

  it('the badge names the kinds', () => {
    const host = drawInto(mounted, () => <RecordBadge kinds={['reps']} />)
    expect(requiredTestValue(host.querySelector('.setrec-mark')).getAttribute('aria-label')).toBe(
      'Record: Most reps at this weight',
    )
  })
})
