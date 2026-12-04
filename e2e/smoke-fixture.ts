import { expect, test as base, type Locator, type Page } from '@playwright/test'
import { startStack } from './stack.ts'

export const test = base.extend<{ app: App }, { stack: Awaited<ReturnType<typeof startStack>> }>({
  stack: [
    async ({}, use) => {
      const stack = await startStack({ trainers: true })
      try {
        await use(stack)
      } finally {
        await stack.stop()
      }
    },
    { scope: 'worker', timeout: 60_000 },
  ],
  app: async ({ context, page, stack }, use, info) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.stack ?? error.message))
    page.on('console', (message) => {
      if (message.type() !== 'error') return
      const { url } = message.location()
      errors.push(`${message.text()} (${url})`)
    })

    const name = `Smoke lifter ${info.testId.slice(-12)} ${info.repeatEachIndex}`
    const registered = await context.request.post(stack.url + '/api/register/password', {
      data: { name, password: 'test-only workout password' },
    })
    expect(registered.ok(), await registered.text()).toBe(true)
    // These are signed-in returning users, so the optional first-run tour does not interrupt clicks.
    await page.addInitScript(() => localStorage.setItem('gym_tour_v1', JSON.stringify({ done: Date.now() })))
    await use({
      open: (path) => page.goto(stack.url + '/#' + path),
      seed: async (state) => {
        const response = await context.request.put(stack.url + '/api/data', {
          data: { baseRev: 0, stamped: true, state },
        })
        expect(response.ok(), await response.text()).toBe(true)
      },
      state: async () => {
        const response = await context.request.get(stack.url + '/api/data')
        expect(response.ok()).toBe(true)
        return (await response.json()).state
      },
    })
    expect(errors).toEqual([])
  },
})

interface App {
  open: (path: string) => ReturnType<Page['goto']>
  seed: (state: Record<string, unknown>) => Promise<void>
  state: () => Promise<Record<string, unknown>>
}

export function button(root: Page | Locator, name: string | RegExp) {
  return root.getByRole('button', { name, exact: typeof name === 'string' })
}

export function heading(root: Page | Locator, name: string, level = 1) {
  return root.getByRole('heading', { name, exact: true, level })
}

export function tab(page: Page, name: string) {
  return button(page.getByRole('navigation'), name)
}

export async function enter(field: Locator, value: string) {
  await field.fill(value)
  await field.press('Tab')
}

export async function pickExercise(page: Page, name: string, bodyPart?: string) {
  const picker = page.getByRole('dialog')
  await picker.getByPlaceholder(/^Search .* exercises/).fill(name)
  if (bodyPart) await button(picker, bodyPart).click()
  await picker.getByText(new RegExp(`^${name}$`, 'i')).click()
}
