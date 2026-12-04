/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The intake's two requests through src/data/ (migration-plan.md, C6): the disclosure is asked
// fresh every time the consent screen opens, a plan request asks the data-sharing question first
// and sends nothing on "Not now", and the started job is noted for the chat.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { _resetAiConsent, hasAiConsent, consentTarget } from '../../lib/coach-consent.ts'
import { awaitedJob, settleAwaited } from '../../lib/coach-awaited.ts'

const mocks = vi.hoisted(() => ({ answer: true, asked: 0 }))
vi.mock('../../lib/api-client.ts', () => ({ apiClient: vi.fn() }))
vi.mock('../../components/CoachConsentSheet.solid.tsx', () => ({
  askAiConsent: vi.fn(async () => {
    mocks.asked++
    return mocks.answer
  }),
}))

const { apiClient } = await import('../../lib/api-client.ts')
const { readDisclosure, sendPlan } = await import('./plan-request.ts')
const request = vi.mocked(apiClient)
const DISCLOSURE = { provider: 'openai', providerLabel: 'OpenAI API', host: 'api.openai.com', categories: ['plan'] }

beforeEach(() => {
  localStorage.clear()
  _resetAiConsent()
  settleAwaited()
  mocks.answer = true
  mocks.asked = 0
  request.mockReset()
  useStore.setState({ user: { id: 'u1' } } as never)
})
afterEach(() => useStore.setState({ user: null } as never))

describe('the intake requests', () => {
  it('asks for the disclosure fresh each time', async () => {
    request.mockResolvedValueOnce(DISCLOSURE).mockResolvedValueOnce({ ...DISCLOSURE, host: 'other.example' })
    await expect(readDisclosure()).resolves.toEqual(DISCLOSURE)
    await expect(readDisclosure()).resolves.toMatchObject({ host: 'other.example' })
    expect(request).toHaveBeenCalledTimes(2)
    expect(request).toHaveBeenCalledWith('/api/coach/disclosure', expect.objectContaining({ method: 'GET' }))
  })

  it('asks before the first plan, keeps the yes, sends the answers and notes the job', async () => {
    request.mockImplementation(async (url) => {
      if (url === '/api/coach/disclosure') return DISCLOSURE
      if (url === '/api/coach/plan') return { job: { id: 'j1' } }
      return {}
    })
    await expect(sendPlan({ goal: 'muscle', daysPerWeek: 3 })).resolves.toEqual({ job: { id: 'j1' } })
    expect(mocks.asked).toBe(1)
    expect(await hasAiConsent(consentTarget(DISCLOSURE, 'server'))).toBe(true)
    expect(request).toHaveBeenCalledWith(
      '/api/coach/plan',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ intake: { goal: 'muscle', daysPerWeek: 3 } }) }),
    )
    expect(awaitedJob()).toBe('j1')
  })

  it('"Not now" sends nothing and rejects quietly with code declined', async () => {
    mocks.answer = false
    request.mockResolvedValue(DISCLOSURE)
    await expect(sendPlan({ goal: 'muscle' })).rejects.toMatchObject({ code: 'declined', quiet: true })
    expect(request.mock.calls.map(([url]) => url)).toEqual(['/api/coach/disclosure'])
    expect(awaitedJob()).toBe(null)
  })
})
