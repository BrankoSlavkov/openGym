/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A run that ended before the chat saw it running, with an outcome settled on another device
// (#779): the reply is in that device's thread, so this one says nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { apiClient } from '../lib/api-client.ts'
import * as t from './coach-chat/chat-screen.test-util.ts'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))

let server: t.CoachServer
/** The next review ends at once, with `outcome`. */
const endsAs = (outcome: string) => {
  server.on['/api/coach/review'] = () => {
    server.status = { ...t.IDLE, last: { id: 'job1', kind: 'review', outcome, errorClass: null, at: Date.now() } }
    return { job: { id: 'job1' } }
  }
}
beforeEach(() => {
  server = t.serveCoach(apiClient)
  server.status = { ...t.IDLE, last: { id: 'old', kind: 'review', outcome: 'nochange', at: 1 } }
  t.setUp({ S: t.profile({ routines: [{ id: 'r1', name: 'Day A', ex: [] }] }) })
})
afterEach(t.unmountChat)

describe('a Coach run settled on another device', () => {
  it('a run that really found nothing says so', async () => {
    endsAs('nochange')
    await t.mountChat()
    await t.click(t.byText(/Review my training/))
    expect(t.replies()).toEqual([expect.objectContaining({ kind: 'nochange' })])
  })

  for (const outcome of ['applied', 'dismissed']) {
    it(`a proposal already ${outcome} elsewhere gets no false "nothing to change"`, async () => {
      endsAs(outcome)
      await t.mountChat()
      await t.click(t.byText(/Review my training/))
      expect(t.chat().at(-1)).toMatchObject({ role: 'user', kind: 'text' })
      expect(t.replies()).toHaveLength(0)
    })
  }
})
