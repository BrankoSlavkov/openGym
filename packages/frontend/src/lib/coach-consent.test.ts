import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The per-provider "may the Coach send your training there?" answer: what counts as a third
// party, how a disclosure becomes something to ask about, and that the answer is kept per
// provider and host, on the phone in a file as well, and can be taken back.
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ files: {} }))

const {
  isLocalHost,
  consentTarget,
  hasAiConsent,
  allowAi,
  withdrawAi,
  aiConsents,
  onAiConsentChange,
  _resetAiConsent,
} = await import('./coach-consent.ts')

beforeEach(() => {
  mocks.files = {}
  localStorage.clear()
  _resetAiConsent()
})

describe('what is not a third party', () => {
  it.each([
    'localhost:11434',
    '127.0.0.1',
    '[::1]:8080',
    '10.0.0.5',
    '192.168.1.20:11434',
    '172.20.0.3',
    '100.101.102.103',
    'ollama',
    'ollama:11434',
    'gpu-box.local',
    'nas.lan',
    'llm.home.arpa',
    'box.tail1234.ts.net',
    'fd12::1',
  ])("%s is the user's own machine or network", (host) => expect(isLocalHost(host)).toBe(true))

  it.each([
    'api.openai.com',
    'api.anthropic.com',
    'generativelanguage.googleapis.com',
    'openrouter.ai',
    '8.8.8.8',
    '172.32.0.1',
    '192.169.1.1',
    'ollama.example.com',
    '',
    null,
  ])("%s is somebody else's", (host) => expect(isLocalHost(host)).toBe(false))
})

describe('a disclosure, as something to ask about', () => {
  it('names the company a person knows, not the API product', () => {
    expect(requiredTestValue(consentTarget({ provider: 'openai', host: 'api.openai.com' }, 'device')).name).toBe('OpenAI')
    expect(requiredTestValue(consentTarget({ provider: 'anthropic', host: 'api.anthropic.com' }, 'device')).name).toBe('Anthropic')
    expect(requiredTestValue(consentTarget({ provider: 'gemini', host: 'generativelanguage.googleapis.com' }, 'server')).name).toBe(
      'Google Gemini',
    )
    // The server's runtime providers have no base URL, and go to the same companies.
    expect(requiredTestValue(consentTarget({ provider: 'claude', host: null, providerLabel: 'Claude (Anthropic)' }, 'server')).name).toBe(
      'Anthropic',
    )
  })

  it('names a compatible endpoint by its host, and keys on provider and host', () => {
    const a = consentTarget(
      { provider: 'compatible', host: 'OpenRouter.ai', providerLabel: 'OpenAI-compatible endpoint' },
      'device',
    )
    expect(a).toMatchObject({ name: 'openrouter.ai', local: false, via: 'device' })
    const b = consentTarget({ provider: 'compatible', host: 'llm.example.org' }, 'device')
    expect(requiredTestValue(a).key).not.toBe(requiredTestValue(b).key)
    expect(requiredTestValue(consentTarget({ provider: 'compatible', host: 'llm.example.org' }, 'server')).key).not.toBe(requiredTestValue(b).key)
  })

  it('marks a model on the LAN as local, and has nothing to ask for the demo or the test fixture', () => {
    expect(requiredTestValue(consentTarget({ provider: 'compatible', host: '192.168.1.20:11434' }, 'server')).local).toBe(true)
    expect(consentTarget({ provider: 'demo' }, 'server')).toBeNull()
    expect(consentTarget({ provider: 'fixture' }, 'server')).toBeNull()
    expect(consentTarget(null, 'server')).toBeNull()
  })
})

describe('the remembered answer', () => {
  const openai = consentTarget({ provider: 'openai', host: 'api.openai.com' }, 'device')
  const gemini = consentTarget({ provider: 'gemini', host: 'generativelanguage.googleapis.com' }, 'device')

  it('is kept per provider: a yes to one is not a yes to another', async () => {
    expect(await hasAiConsent(openai)).toBe(false)
    await allowAi(requiredTestValue(openai))
    expect(await hasAiConsent(openai)).toBe(true)
    expect(await hasAiConsent(gemini)).toBe(false)
    const [row] = await aiConsents()
    expect(row).toMatchObject({
      key: requiredTestValue(openai).key,
      name: 'OpenAI',
      via: 'device',
      provider: 'openai',
      host: 'api.openai.com',
    })
    expect(Date.parse(row.at)).not.toBeNaN()
  })

  it('survives a restart: from localStorage on the web', async () => {
    await allowAi(requiredTestValue(openai))
    _resetAiConsent()
    expect(await hasAiConsent(openai)).toBe(true)
  })

  it('can be withdrawn, and then it is asked for again', async () => {
    const seen = vi.fn()
    onAiConsentChange(seen)
    await allowAi(requiredTestValue(openai))
    await allowAi(requiredTestValue(gemini))
    await withdrawAi(requiredTestValue(openai).key)
    expect(await hasAiConsent(openai)).toBe(false)
    expect(await hasAiConsent(gemini)).toBe(true)
    expect((await aiConsents()).map((c) => c.key)).toEqual([requiredTestValue(gemini).key])
    expect(seen).toHaveBeenCalledTimes(3)
  })
})
