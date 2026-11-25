import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { EXDB } from './lib/exercises.ts'
import { useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { exConfigSheet, menuSheet, type MenuOptions } from './sheets.tsx'

const ex = EXDB.find((e) => e.id === '0009')
const mounted: Root[] = []

function type(el: HTMLInputElement|null, value: string) {
  requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set).call(el, value)
  requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
}

function renderConfig(onSave = vi.fn()) {
  exConfigSheet(requiredTestValue(ex), { sets: 3, reps: 10, weight: 0, mode: 'reps', prog: 'double' }, onSave)
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  const stepper = [...host.querySelectorAll<HTMLElement>('.stp-w')].find((el) =>
    el.querySelector<HTMLElement>('.stp-l')?.textContent.startsWith('Step'),
  )
  return { host, step: requiredTestValue(stepper).querySelector('input'), onSave }
}

describe('exercise configuration progression step', () => {
  beforeEach(() => {
    globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
    useUI.setState({ sheets: [] })
    useStore.setState((s) => ({ S: { ...s.S, unit: 'kg' } }))
    document.body.innerHTML = ''
  })

  afterEach(() => {
    act(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it('keeps the draft empty while clearing the default so a sub-one comma decimal can be entered', () => {
    const { step } = renderConfig()
    expect(requiredTestValue(step).value).toBe('2.5')

    act(() => {
      type(step, '')
    })
    expect(requiredTestValue(step).value).toBe('')

    act(() => {
      type(step, '0,5')
    })
    expect(requiredTestValue(step).value).toBe('0.5')
  })

  it('blocks saving without a positive progression step but accepts a positive decimal', () => {
    const config = renderConfig()
    const save = [...config.host.querySelectorAll('button')].find((b) =>
      /^(save|add to routine)$/i.test(b.textContent.trim()),
    )

    act(() => {
      type(config.step, '')
    })
    expect(requiredTestValue(config.step).value).toBe('')
    expect(requiredTestValue(config.step).getAttribute('aria-invalid')).toBe('true')
    expect(requiredTestValue(save).disabled).toBe(true)
    expect(config.host.textContent).toContain('Enter a positive step to use this progression rule.')

    act(() => {
      requiredTestValue(save).click()
    })
    expect(config.onSave).not.toHaveBeenCalled()
    expect(useUI.getState().sheets).toHaveLength(1)

    act(() => {
      type(config.step, '0')
    })
    expect(requiredTestValue(save).disabled).toBe(true)

    act(() => {
      type(config.step, '0,5')
    })
    expect(requiredTestValue(config.step).value).toBe('0.5')
    expect(requiredTestValue(config.step).getAttribute('aria-invalid')).not.toBe('true')
    expect(requiredTestValue(save).disabled).toBe(false)

    act(() => {
      requiredTestValue(save).click()
    })
    expect(config.onSave).toHaveBeenCalledWith(expect.objectContaining({ inc: 0.5 }))
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})

// QA 1.3.9: "Convert To Lb?" — the menu title was title-cased whatever it said.
describe('menu sheet title', () => {
  afterEach(() => {
    act(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })
  const titleOf = (opts: MenuOptions) => {
    useUI.setState({ sheets: [] })
    menuSheet({ items: [], ...opts })
    const sheet = useUI.getState().sheets.at(-1)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    mounted.push(root)
    act(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
    return host.querySelector<HTMLElement>('h3')
  }
  it('shows a sentence as written', () => {
    expect(requiredTestValue(titleOf({ title: 'Convert to lb?' })).className).toBe('')
  })
  it('still title-cases an exercise name when asked to', () => {
    expect(requiredTestValue(titleOf({ title: 'barbell curl', titleClass: 'capitalize' })).className).toBe('capitalize')
  })
})
