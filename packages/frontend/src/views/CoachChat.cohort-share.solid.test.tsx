/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Compare with others: the cohort share switch is the server's (POST /api/coach/cohort/share).
// It used to write its boolean into S.coach.share too, the map of what the Coach may read
// (CoachSees.solid.tsx), so a tap reset those choices.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { apiClient } from '../lib/api-client.ts'
import { useStore } from '../store/useStore.ts'
import { interact } from '../test-mount.ts'
import * as t from './coach-chat/chat-screen.test-util.ts'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))

const COHORT = '/api/coach/cohort'
let server: t.CoachServer
const S = t.profile()
S.coach = { ...S.coach, share: { history: false, notes: true } }
const openSheet = async () => {
  await t.mountChat()
  await t.click(t.byText(/^Compare$/))
  const sheet = t.topSheet()
  await t.settle()
  return sheet
}

beforeEach(() => {
  server = t.serveCoach(apiClient)
  server.on[COHORT] = () => ({ ok: false, enabled: true, sharing: false })
  t.setUp({ S: structuredClone(S), config: { coach: { enabled: true, community: true } } })
})
afterEach(t.unmountChat)

describe('the cohort comparison', () => {
  it('saves the share on the server, reads it back, and leaves what the Coach may read alone', async () => {
    const sheet = await openSheet()
    const sw = sheet.querySelector('button[role="switch"]')
    expect(sw?.getAttribute('aria-checked')).toBe('false')
    server.on[COHORT] = () => ({ ok: false, enabled: true, sharing: true, people: 1, minPeople: 3 })
    await t.click(sw)
    expect(server.calls.find((c) => c.path === COHORT + '/share')?.body).toEqual({ share: true })
    expect(server.count(COHORT)).toBe(2)
    expect(sheet.textContent).toContain('Not enough people are sharing yet (1 of 3 needed).')
    expect(useStore.getState().S.coach?.share).toEqual({ history: false, notes: true })
  })

  it('shows each lift beside the median', async () => {
    server.on[COHORT] = () => ({
      ok: true,
      sharing: true,
      people: 4,
      rankPct: 60,
      sessionsPerWeek: { you: 3, median: 2.5 },
      exercises: [{ id: '0025', name: 'Bench press', people: 3, you: 80, median: 100 }],
    })
    const sheet = await openSheet()
    expect(sheet.textContent).toContain('60%')
    expect(sheet.textContent).toContain('You · 80')
    expect([...sheet.querySelectorAll('i')].map((i) => i.style.width)).toEqual(['80%', '100%'])
  })

  it('drops what was asked for another account', async () => {
    const answer = t.deferred()
    server.on[COHORT] = () => answer.promise
    const sheet = await openSheet()
    interact(() => useStore.setState({ user: { id: 'u2' } } as never))
    answer.resolve({ ok: true, sharing: true, people: 99 })
    await t.settle()
    expect(sheet.textContent).not.toContain('99')
    expect(t.toast).not.toHaveBeenCalled()
  })
})
