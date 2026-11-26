/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// What a dumbbell weight means (#474), the Solid picker (B3): the meaning in force is lit, a tap
// hands the pick on, and the line under it says what the pick does (once for a one-arm lift).
import { createSignal } from 'solid-js'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { EXIDX } from '../../../lib/exercises.ts'
import { isOneArm } from '../../../lib/dumbbells.ts'
import type { DbLoadMode } from '../../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../../test-mount.ts'
import DbLoadPicker from './DbLoadPicker.solid.tsx'

const BENCH = EXIDX['0289']! // dumbbell bench press
const ONE_ARM = Object.values(EXIDX).find((e) => e.eq === 'dumbbell' && isOneArm({ id: e.id }))!
let root: TestRoot | null = null
afterEach(() => interact(() => root?.unmount()))

function mount(ex: typeof BENCH) {
  const host = document.createElement('div')
  const [value, setValue] = createSignal<DbLoadMode>('as')
  const picks: DbLoadMode[] = []
  root = mountRoot(host)
  interact(() =>
    root!.render(() => (
      <DbLoadPicker
        ex={ex}
        value={value()}
        onChange={(v) => {
          picks.push(v)
          setValue(v)
        }}
      />
    )),
  )
  const seg = (t: string) =>
    [...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === t)!
  return { host, picks, seg }
}

describe('DbLoadPicker (Solid)', () => {
  it('lights the meaning in force and says what a pick does', () => {
    const { host, picks, seg } = mount(BENCH)
    expect(seg('As entered').classList.contains('on')).toBe(true)
    expect(host.textContent).toContain('Counted as you type it')
    interact(() => seg('Each').click())
    expect(picks).toEqual(['each'])
    expect(seg('Each').classList.contains('on')).toBe(true)
    expect(host.textContent).toContain('so 20 means 20 in each hand')
    interact(() => seg('Both').click())
    expect(host.textContent).toContain('Both together, so 40 means two 20s.')
  })

  it('counts a one-arm lift once', () => {
    const { host, seg } = mount(ONE_ARM)
    interact(() => seg('Each').click())
    expect(host.textContent).toContain('One arm, so it counts once.')
  })
})
