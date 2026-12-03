/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// "Your form videos" of an exercise, in Solid (migration-plan.md, E1; moved from SetVideo.test.tsx):
// newest first, one played in a sheet with Remove, two dates side by side, nothing without videos,
// and nothing while the Form videos module is off.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { _setMediaStore } from '../../lib/media-store.ts'
import { formVideosFor } from '../../lib/set-videos.ts'
import { requiredTestValue } from '../../test-required.ts'
import { $ } from '../../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import { buttonIn, mountTopSheet, unmountAll } from '../sheets/top-sheet.test-util.ts'
import { CompareVideos } from './CompareVideos.solid.tsx'
import FormVideosSection from './FormVideosSection.solid.tsx'
import { memoryMedia, settle, video } from './set-video.test-util.ts'

const mounted: TestRoot[] = []
const S = () => useStore.getState().S
function draw(view: () => import('@solidjs/web').JSX.Element) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(view))
  return host
}
const saved = (id: string, d: string, n: number, w: number) => ({
  id,
  d,
  start: Date.parse(d + 'T08:00:00Z'),
  end: Date.parse(d + 'T09:00:00Z'),
  name: 'Legs',
  prs: [],
  entries: [{ id: '0043', target: { sets: 1, reps: 5 }, sets: [{ w, r: 5, done: true, media: [video(n)] }] }],
})

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  document.body.innerHTML = ''
  memoryMedia()
  useStore.setState({
    S: {
      ...structuredClone(DEF),
      active: null,
      workouts: [saved('w1', '2026-08-01', 1, 80), saved('w2', '2026-09-01', 2, 90), saved('w3', '2026-10-01', 3, 100)],
    },
    user: null,
    config: null,
  })
})
afterEach(() => {
  unmountAll(mounted)
  _setMediaStore(null)
})

describe('Your form videos', () => {
  it("lists the exercise's videos newest first and plays one in a sheet, with Remove", async () => {
    const host = draw(() => <FormVideosSection exId="0043" />)
    expect($(host, 'h4').textContent).toBe('Your form videos')
    const tiles = [...host.querySelectorAll<HTMLElement>('.fv-tile')]
    const sets = tiles.map((t) => $(t, '.fv-set').textContent)
    expect(sets[0]).toContain('100')
    expect(sets[1]).toContain('90')
    expect(sets[2]).toContain('80')
    interact(() => tiles[0].click())
    const sheet = mountTopSheet(mounted)
    expect(sheet.querySelector('.fv-player')).not.toBeNull()
    interact(() => $(sheet, 'button[aria-label="Remove video"]').click())
    const remove = [...sheet.querySelectorAll<HTMLButtonElement>('.fv-ask button')].find(
      (b) => b.textContent === 'Remove',
    )
    interact(() => requiredTestValue(remove).click())
    expect(formVideosFor(S(), '0043').map((x) => x.d)).toEqual(['2026-09-01', '2026-08-01'])
    expect(requiredTestValue(S().workouts.find((w) => w.id === 'w3'))._ts).toBeGreaterThan(0)
    expect(useUI.getState().sheets).toHaveLength(0)
    // The list follows the store: the removed one is gone from the strip too.
    expect(host.querySelectorAll('.fv-tile')).toHaveLength(2)
    await settle()
  })

  it('compares two dates: the newest with the oldest to start, both muted and in step', async () => {
    const host = draw(() => <FormVideosSection exId="0043" />)
    interact(() => requiredTestValue(buttonIn(host, 'Compare two dates')).click())
    const picked = [...host.querySelectorAll<HTMLElement>('.fv-tile')].map((t) => t.getAttribute('aria-pressed'))
    expect(picked).toEqual(['true', 'false', 'true'])
    // A tap changes the pair: one unpicked leaves Compare waiting for a second date.
    interact(() => host.querySelectorAll<HTMLElement>('.fv-tile')[0].click())
    expect(requiredTestValue(buttonIn(host, 'Compare')).disabled).toBe(true)
    interact(() => host.querySelectorAll<HTMLElement>('.fv-tile')[0].click())
    interact(() => requiredTestValue(buttonIn(host, 'Compare')).click())
    const sheet = mountTopSheet(mounted)
    expect([...sheet.querySelectorAll('figcaption b')]).toHaveLength(2)
    expect(sheet.querySelector('button[aria-label="Restart both"]')).not.toBeNull()
    interact(() => $(sheet, 'button[aria-label="Pause both"]').click())
    expect(sheet.querySelector('button[aria-label="Play both"]')).not.toBeNull()
    await settle()
  })

  it('shows nothing for an exercise without videos, or with the module off', () => {
    expect(draw(() => <FormVideosSection exId="0025" />).innerHTML).toBe('')
    useStore.setState((s) => ({ S: { ...s.S, modules: { ...s.S.modules, videos: false } } }))
    expect(draw(() => <FormVideosSection exId="0043" />).innerHTML).toBe('')
  })

  it('the compare view renders a pair it is handed', () => {
    const items = formVideosFor(S(), '0043')
    const host = draw(() => <CompareVideos pair={[items[0], items[2]]} exId="0043" />)
    expect(host.querySelectorAll('.fv-side')).toHaveLength(2)
  })
})
