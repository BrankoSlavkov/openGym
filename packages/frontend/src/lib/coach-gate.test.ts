import { describe, expect, it } from 'vite-plus/test'
import { coachGate } from './coach-gate.ts'

const base = { config: {}, user: { id: 'u' }, ready: true, coachOn: true, asked: false }

describe('coachGate', () => {
  it('signed in, the boot config (no coach key) is not an answer yet: ask', () => {
    expect(coachGate(base)).toEqual({ ok: false, known: false, ask: true })
    expect(coachGate({ ...base, asked: true })).toEqual({ ok: false, known: true, ask: false })
  })
  it('nothing is known or asked before the store is ready', () => {
    expect(coachGate({ ...base, ready: false })).toEqual({ ok: false, known: false, ask: false })
  })
  it('a session config decides at once; switched off in Modules is no Coach', () => {
    const on = { ...base, config: { coach: { enabled: true } } }
    expect(coachGate(on)).toEqual({ ok: true, known: true, ask: false })
    expect(coachGate({ ...on, coachOn: false })).toEqual({ ok: false, known: true, ask: false })
  })
  it('signed out there is nothing to ask for', () => {
    expect(coachGate({ ...base, user: null })).toEqual({ ok: false, known: true, ask: false })
  })
})
