/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The workout's pieces drawn by React and by Solid side by side (migration-plan.md, E1): while the
// React workout still draws the React ones (until E3), both run on the same plain cores, so the
// markup must match, icons aside (Lucide in Solid).
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { createElement } from 'react'
import { DEF, useStore } from '../../store/useStore.ts'
import type { WorkoutEntry } from '../../lib/domain-types.ts'
import type { TestRoot } from '../../test-mount.ts'
import { unmountAll } from '../sheets/top-sheet.test-util.ts'
import { drawInto, withoutIcons } from './draw.test-util.ts'
import ReactCardio from '../CardioEffortChip.tsx'
import SolidCardio from '../CardioEffortChip.solid.tsx'
import { RecordHintLine as ReactHint, RecordMark as ReactMark } from '../SetRecord.tsx'
import { RecordHintLine as SolidHint, RecordMark as SolidMark } from '../SetRecord.solid.tsx'
import ReactChips from '../WorkoutChips.tsx'
import SolidChips from '../WorkoutChips.solid.tsx'
import { BandChips as ReactBands } from '../Bands.tsx'
import { BandChips as SolidBands } from '../Bands.solid.tsx'
import { TempoTag as ReactTempoTag } from '../Tempo.tsx'
import SolidTempoTag from '../TempoTag.solid.tsx'
import { WorkoutSettings as ReactSettings } from '../WorkoutSettingsSheet.tsx'
import { WorkoutSettings as SolidSettings } from '../WorkoutSettingsSheet.solid.tsx'

const mounted: TestRoot[] = []
afterEach(() => unmountAll(mounted))
const same = (react: ReturnType<typeof createElement>, solid: () => import('@solidjs/web').JSX.Element) =>
  expect(withoutIcons(drawInto(mounted, solid))).toBe(withoutIcons(drawInto(mounted, react)))
const noop = vi.fn()

describe('React and Solid workout pieces', () => {
  it('the cardio effort chip, rated and not', () => {
    for (const value of [null, 6.5]) {
      same(createElement(ReactCardio, { value, onOpen: noop, className: 'x' }), () => (
        <SolidCardio value={value} onOpen={noop} class="x" />
      ))
    }
  })

  it('the record mark and hint', () => {
    same(createElement(ReactMark, { kinds: ['weight', 'volume'] }), () => <SolidMark kinds={['weight', 'volume']} />)
    const hint = { pct: 101, moreReps: null, record: ['reps' as const] }
    same(createElement(ReactHint, { hint }), () => <SolidHint hint={hint} />)
  })

  it('the chip row', () => {
    const entries: WorkoutEntry[] = [
      {
        id: '0043',
        target: { sets: 2, reps: 5 },
        sets: [
          { w: 1, r: 5, done: true },
          { w: 1, r: 5 },
        ],
      },
      { id: '0289', sg: 'a', target: { sets: 1, reps: 5 }, sets: [{ w: 1, r: 5 }] },
      { id: '0025', sg: 'a', target: { sets: 1, reps: 5 }, sets: [{ w: 1, r: 5, done: true }] },
    ]
    same(createElement(ReactChips, { entries, cur: 1, onPick: noop }), () => (
      <SolidChips entries={entries} cur={1} onPick={noop} />
    ))
  })

  it('the band chips, and the add chip without bands', () => {
    useStore.setState((s) => ({ S: { ...s.S, bands: [{ id: 'r', name: 'Red', color: '#eb5757', level: 'L1' }] } }))
    same(createElement(ReactBands, { value: ['r'], onToggle: noop, className: 'plan', label: 'Bands' }), () => (
      <SolidBands value={['r']} onToggle={noop} class="plan" label="Bands" />
    ))
    useStore.setState((s) => ({ S: { ...s.S, bands: [] } }))
    same(createElement(ReactBands, { value: [], onToggle: noop }), () => <SolidBands value={[]} onToggle={noop} />)
  })

  it('the tempo tag', () => {
    same(createElement(ReactTempoTag, { tempo: '3-1-X-0', onClick: noop }), () => (
      <SolidTempoTag tempo="3-1-X-0" onClick={noop} />
    ))
  })

  it('the settings sheet says the same rows, values and choices', () => {
    useStore.setState({
      S: { ...structuredClone(DEF), restSec: 75, effort: 'rpe', gifSize: 'off', workoutView: 'list' },
    })
    const text = (host: HTMLElement) =>
      [...host.querySelectorAll('.lrow')].map((r) =>
        [
          r.querySelector('.lrow-t')?.textContent,
          r.querySelector('.lrow-v')?.textContent ?? '',
          r.querySelector('.lrow-s')?.textContent ?? '',
          r.querySelector('button.on')?.textContent ?? '',
          r.querySelector('[role=switch]')?.getAttribute('aria-checked') ?? '',
        ].join('|'),
      )
    const react = text(drawInto(mounted, createElement(ReactSettings, { close: noop })))
    const solid = text(drawInto(mounted, () => <SolidSettings close={noop} />))
    expect(solid).toEqual(react)
    expect(react).toContain('Rest timer|1:15|||')
  })
})
