// @vitest-environment happy-dom
// createCoachGate: a cold start on #/coach waits for this session's config before deciding
// (QA v1.4.2), like useCoachGate.
import { describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, createSignal, flush } from 'solid-js'
import { createCoachGate } from './create-coach-gate.ts'

type Config = { coach?: { enabled?: boolean } | null } | null
const settle = () => new Promise((r) => setTimeout(r, 0))

function setup({ config = null as Config, user = null as unknown, ready = false, coachOn = true } = {}) {
  const [cfg, setConfig] = createSignal<Config>(config)
  const [usr, setUser] = createSignal<unknown>(user)
  const [rdy, setReady] = createSignal(ready)
  const [on, setOn] = createSignal(coachOn)
  const answer: { resolve?: () => void } = {}
  const refreshConfig = vi.fn(
    () =>
      new Promise<void>((r) => {
        answer.resolve = r
      }),
  )
  let gate!: ReturnType<typeof createCoachGate>
  const dispose = createRoot((d) => {
    gate = createCoachGate({ config: cfg, user: usr, ready: rdy, coachOn: on, refreshConfig })
    return d
  })
  flush()
  return { gate, setConfig, setUser, setReady, setOn, refreshConfig, answer, dispose }
}

describe('createCoachGate', () => {
  it('waits for the store to be ready before it knows anything', () => {
    const t = setup({ config: {} })
    expect(t.gate.known()).toBe(false)
    t.setReady(true)
    flush()
    expect(t.gate.known()).toBe(true) // signed out: the boot config is the answer
    expect(t.gate.ok()).toBe(false)
    expect(t.refreshConfig).not.toHaveBeenCalled()
    t.dispose()
  })

  it('signed in with a config that has no coach key: asks once, decides after the answer', async () => {
    const t = setup({ config: {}, user: { id: 'u' }, ready: true })
    expect(t.refreshConfig).toHaveBeenCalledTimes(1)
    expect(t.gate.known()).toBe(false)
    t.answer.resolve?.()
    await settle()
    flush()
    expect(t.gate.known()).toBe(true)
    expect(t.gate.ok()).toBe(false)
    expect(t.refreshConfig).toHaveBeenCalledTimes(1)
    t.dispose()
  })

  it('a session config with the Coach on is known and ok at once', () => {
    const t = setup({ config: { coach: { enabled: true } }, user: { id: 'u' }, ready: true })
    expect(t.gate.known()).toBe(true)
    expect(t.gate.ok()).toBe(true)
    expect(t.refreshConfig).not.toHaveBeenCalled()
    t.setOn(false) // Settings → Modules: switched off is no Coach anywhere
    flush()
    expect(t.gate.ok()).toBe(false)
    expect(t.gate.known()).toBe(true)
    t.dispose()
  })

  it('an answer that lands after the question went away changes nothing', async () => {
    const t = setup({ config: {}, user: { id: 'u' }, ready: true })
    expect(t.refreshConfig).toHaveBeenCalledTimes(1)
    t.setConfig({ coach: { enabled: false } }) // the store got there another way
    flush()
    expect(t.gate.known()).toBe(true)
    t.setUser({ id: 'v' })
    t.setConfig({})
    flush()
    expect(t.refreshConfig).toHaveBeenCalledTimes(2) // a new question for the new state
    t.dispose()
  })
})
