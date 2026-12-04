/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { describe, expect, it } from 'vite-plus/test'
import {
  mocks,
  status,
  mount,
  tap,
  btn,
  sent,
  blurWith,
  pick,
  host,
} from './admin-coach/admin-coach.test-util.solid.tsx'

describe('AdminCoach — endpoint', () => {
  it('a changed base URL is written on blur; an unchanged one writes nothing', async () => {
    mocks.routes['/api/admin/coach'] = status({
      provider: 'compatible',
      baseUrl: 'http://ollama:11434',
      model: null,
      auth: { state: 'optional' },
    })
    await mount()
    const field = [...host.querySelectorAll<HTMLInputElement>('input.field')][0]
    expect(field.value).toBe('http://ollama:11434')

    await blurWith(field, 'http://ollama:11434')
    expect(sent('/api/admin/coach/config')).toHaveLength(0)

    await blurWith(field, 'http://lan-gpu:8000')
    expect(sent('/api/admin/coach/config')).toEqual([
      { path: '/api/admin/coach/config', method: 'POST', body: { baseUrl: 'http://lan-gpu:8000' } },
    ])
  })

  it('a server-refused endpoint is reported and the card keeps showing the endpoint still in force', async () => {
    mocks.routes['/api/admin/coach'] = status({
      provider: 'compatible',
      baseUrl: 'http://ollama:11434',
      model: null,
      auth: { state: 'optional' },
    })
    mocks.routes['/api/admin/coach/config'] = new Error('endpoint must not contain a path')
    await mount()
    await blurWith([...host.querySelectorAll<HTMLInputElement>('input.field')][0], 'http://ollama:11434/v1')
    expect(mocks.toast).toHaveBeenCalledWith('endpoint must not contain a path')
    expect(host.textContent).toContain('http://ollama:11434')
  })

  it('a provider with a fixed endpoint shows no Endpoint step at all', async () => {
    await mount()
    const steps = [...host.querySelectorAll<HTMLElement>('.adm-step-t b')].map((e) => e.textContent)
    expect(steps).toEqual(['Provider', 'Credential', 'Model', 'Test'])
  })
})

describe('AdminCoach — model', () => {
  it('picking from the served list writes that model', async () => {
    mocks.routes['/api/admin/coach'] = status({ knownModels: ['claude-haiku-4', 'claude-sonnet-4'] })
    await mount()
    const select = host.querySelector<HTMLSelectElement>('select.adm-select')
    await pick(select, 'claude-haiku-4')
    expect(sent('/api/admin/coach/config')).toEqual([
      { path: '/api/admin/coach/config', method: 'POST', body: { model: 'claude-haiku-4' } },
    ])
  })

  it('picking the blank "Default" row clears the model rather than writing an empty string as a name', async () => {
    mocks.routes['/api/admin/coach'] = status({
      knownModels: ['claude-haiku-4', 'claude-sonnet-4'],
      models: { anthropic: 'claude-haiku-4' },
      model: 'claude-haiku-4',
    })
    await mount()
    await pick(host.querySelector<HTMLSelectElement>('select.adm-select'), '')
    expect(sent('/api/admin/coach/config')[0].body).toEqual({ model: '' })
  })

  // DEFECT (see the report): the <select> reads `d.model` for its value but guards it with
  // `models.includes(d.model)`, so a model that IS configured but is no longer served by the
  // endpoint falls back to '' — the select shows "Default (…)" while the step's own summary
  // line right above it shows the real, configured model. The option the code renders for
  // exactly this case ("… (not in the list)") can never appear as the selected one.
  //
  // This is the screen an operator is on while working out why jobs fail, and it tells them the
  // default is in use when it is not.
  it('a configured model the endpoint no longer serves is shown as chosen, not as the default', async () => {
    mocks.routes['/api/admin/coach'] = status({
      knownModels: ['claude-haiku-4', 'claude-sonnet-4'],
      models: { anthropic: 'claude-3-opus' },
      model: 'claude-3-opus',
    })
    await mount()
    const select = host.querySelector<HTMLSelectElement>('select.adm-select')
    expect([...requiredTestValue(select).options].map((o) => o.value)).toContain('claude-3-opus')
    expect(requiredTestValue(select).value).toBe('claude-3-opus')
    // …and the summary line and the control must not disagree with each other.
    const hint = [...host.querySelectorAll<HTMLElement>('.adm-step-t')].find((e) => e.textContent.startsWith('Model'))
    expect(requiredTestValue(hint).textContent).toContain('claude-3-opus')
  })

  it('with no list loaded the field is free text, seeded from the per-provider model and not the effective default', async () => {
    mocks.routes['/api/admin/coach'] = status({ knownModels: null, models: {}, model: 'claude-sonnet-4' })
    await mount()
    const field = [...host.querySelectorAll<HTMLInputElement>('input.field')][0]
    // `model` is the provider's default here, not a chosen one — the box must stay empty so
    // blurring it does not write the default in as an explicit choice.
    expect(field.value).toBe('')
    await blurWith(field, 'claude-haiku-4')
    expect(sent('/api/admin/coach/config')[0].body).toEqual({ model: 'claude-haiku-4' })
  })

  it('"List models" replaces the free-text box with the provider\'s own list and counts it', async () => {
    mocks.routes['/api/admin/coach/models'] = { ok: true, models: ['m1', 'm2', 'm3'] }
    await mount()
    expect(host.querySelector<HTMLSelectElement>('select.adm-select')).toBeFalsy()
    await tap(btn('List models'))
    expect(sent('/api/admin/coach/models')).toEqual([{ path: '/api/admin/coach/models', method: 'POST', body: {} }])
    expect(mocks.toast).toHaveBeenCalledWith('3 models')
    expect(
      [...requiredTestValue(host.querySelector<HTMLSelectElement>('select.adm-select')).options].map((o) => o.value),
    ).toEqual(['', 'm1', 'm2', 'm3'])
  })

  it("a refused list keeps the free-text box and shows the provider's reason, never an empty dropdown", async () => {
    mocks.routes['/api/admin/coach/models'] = { ok: false, error: '401 invalid x-api-key', models: [] }
    await mount()
    await tap(btn('List models'))
    expect(mocks.toast).toHaveBeenCalledWith('401 invalid x-api-key')
    expect(host.querySelector<HTMLSelectElement>('select.adm-select')).toBeFalsy()
  })

  it('a refused list with no reason still says something an operator can act on', async () => {
    mocks.routes['/api/admin/coach/models'] = { ok: false, models: [] }
    await mount()
    await tap(btn('List models'))
    expect(mocks.toast).toHaveBeenCalledWith('Could not list models')
  })

  it('a listing request that never lands leaves the button usable instead of stuck on "busy"', async () => {
    mocks.routes['/api/admin/coach/models'] = new Error('HTTP 504')
    await mount()
    await tap(btn('List models'))
    expect(mocks.toast).toHaveBeenCalledWith('HTTP 504')
    expect(requiredTestValue(btn('List models')).disabled).toBe(false)
    expect(host.querySelector<HTMLSelectElement>('select.adm-select')).toBeFalsy()
  })
})
