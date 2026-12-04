/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Connections → Calendar feed: off it offers the link, on it shows and copies it,
// changes what it shows without a new address, and a new link or Turn off asks first.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, type TestRoot } from '../test-mount.ts'
import { useUI } from '../store/useUI.ts'
import { mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'

type Feed = { on: boolean; done?: boolean; url?: string }
type Confirm = Parameters<typeof import('./sheets/ConfirmSheet.solid.tsx').confirmSheet>[0]
const mocks = vi.hoisted(() => ({
  feed: { on: false } as Feed,
  calls: [] as [string, unknown][],
  confirm: null as Confirm | null,
  copied: null as string | null,
}))
vi.mock('../lib/api.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api.ts')>()),
  api: vi.fn(async (p: string, o?: { method?: string; body?: string }) => {
    mocks.calls.push([p, o?.body ? JSON.parse(o.body) : null])
    if (p === '/api/calendar' && o?.method === 'POST') {
      const b = JSON.parse(requiredTestValue(o.body))
      mocks.feed = {
        on: true,
        done: b.done,
        url:
          b.renew || !mocks.feed.url
            ? 'https://gym.example.com/api/calendar/ogt_' + (b.renew ? 'B' : 'A').repeat(43) + '.ics'
            : mocks.feed.url,
      }
    }
    if (p === '/api/calendar/revoke') mocks.feed = { on: false }
    return mocks.feed
  }),
}))
vi.mock('./sheets/ConfirmSheet.solid.tsx', () => ({
  confirmSheet: (o: Confirm) => {
    mocks.confirm = o
  },
}))
vi.mock('../lib/clipboard.ts', () => ({
  copyText: async (v: string) => {
    mocks.copied = v
    return true
  },
}))

const { calendarFeedSheet } = await import('./CalendarFeedSheet.solid.tsx')
const mounted: TestRoot[] = []
let host: HTMLDivElement
const btn = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const flush = async () => {
  for (let i = 0; i < 6; i++)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
}
const open = async () => {
  interact(() => calendarFeedSheet())
  host = mountTopSheet(mounted)
  await vi.waitFor(() => expect(host.textContent).not.toContain('Loading…'))
}
beforeEach(() => {
  mocks.feed = { on: false }
  mocks.calls = []
  mocks.confirm = null
  mocks.copied = null
})
afterEach(() => {
  unmountAll(mounted)
  useUI.setState({ sheets: [] })
})

describe('the calendar feed sheet', () => {
  it('makes the link, shows it, copies it', async () => {
    await open()
    interact(() => $(host, '[role="switch"]').click())
    interact(() => requiredTestValue(btn('Make my calendar link')).click())
    await flush()
    expect(mocks.calls.at(-1)).toEqual(['/api/calendar', { done: true }])
    expect($(host, '.cal-url').textContent).toMatch(/ogt_A+\.ics$/)
    expect(host.querySelector('.intg-pill')?.textContent).toBe('Connected')
    interact(() => requiredTestValue(btn('Copy link')).click())
    await flush()
    expect(mocks.copied).toMatch(/^https:\/\/gym\.example\.com\/api\/calendar\//)
  })

  it('the workouts switch keeps the address; a new link and Turn off ask first', async () => {
    mocks.feed = { on: true, done: false, url: 'https://gym.example.com/api/calendar/ogt_' + 'A'.repeat(43) + '.ics' }
    await open()
    interact(() => $(host, '[role="switch"]').click())
    await flush()
    expect(mocks.calls.at(-1)).toEqual(['/api/calendar', { done: true }])
    expect($(host, '.cal-url').textContent).toMatch(/ogt_A+/)
    interact(() => requiredTestValue(btn('Make a new link')).click())
    expect(requiredTestValue(mocks.confirm).title).toBe('Make a new link?')
    await interactAsync(async () => {
      requiredTestValue(mocks.confirm).onConfirm?.()
    })
    await flush()
    expect($(host, '.cal-url').textContent).toMatch(/ogt_B+/)
    interact(() => requiredTestValue(btn('Turn off')).click())
    await interactAsync(async () => {
      requiredTestValue(mocks.confirm).onConfirm?.()
    })
    await flush()
    expect(btn('Make my calendar link')).toBeTruthy()
  })
})
