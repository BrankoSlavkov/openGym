// Performance probe for the Solid migration (migration-plan.md, S0 baseline and F3).
//
//   bun run build && PERF_OUT=perf.json npx playwright test e2e/perf.spec.ts
//
// Seeds one account with a year of history, then measures, on the built app against the real api:
//   - startup: navigation start to the first page drawn (boot logo gone, Home visible)
//   - interactions: the Event Timing durations (input to next paint) of ticking sets in a
//     running workout, opening the exercise picker and typing into its search
// Numbers go to the console and, with PERF_OUT, to a JSON file. Each run is noisy; compare runs
// made on the same machine, three of each.
import { writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { startStack } from './stack.ts'

const DAY = 86_400_000
const EXERCISES = ['0001', '0002', '0003', '0004', '0005', '0006']

function seedState() {
  const routine = {
    id: 'perf',
    name: 'Perf day',
    ex: EXERCISES.map((id) => ({ id, sets: 4, reps: 8, weight: 40 })),
  }
  const now = Date.now()
  const workouts = Array.from({ length: 150 }, (_, i) => {
    const start = now - (i + 1) * 2 * DAY
    return {
      id: 'w' + i,
      d: new Date(start).toISOString().slice(0, 10),
      start,
      end: start + 3_600_000,
      routineIds: ['perf'],
      name: 'Perf day',
      entries: EXERCISES.map((id, k) => ({
        id,
        rid: 'perf',
        sets: Array.from({ length: 4 }, () => ({ w: 40 + k * 5 - (i % 10), r: 8, done: true, at: start })),
      })),
    }
  })
  return { routines: [routine], workouts, workoutView: 'list', previewStart: false }
}

/** Collects Event Timing entries (input delay + processing + paint) from the page's start. */
async function watchInteractions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __events: { name: string; duration: number }[] }
    w.__events = []
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as PerformanceEventTiming[])
        if (e.interactionId) w.__events.push({ name: e.name, duration: e.duration })
    }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit)
  })
}

const takeEvents = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __events: { name: string; duration: number }[] }
    const out = w.__events
    w.__events = []
    return out
  })

const summary = (events: { duration: number }[]) => {
  const d = events.map((e) => e.duration).sort((a, b) => a - b)
  const at = (q: number) => d[Math.min(d.length - 1, Math.floor(q * d.length))] ?? 0
  return { count: d.length, p50: at(0.5), p75: at(0.75), max: d.at(-1) ?? 0 }
}

test('performance probe', async ({ page, context }) => {
  test.setTimeout(180_000)
  const stack = await startStack()
  const result: Record<string, unknown> = {}
  try {
    const registered = await context.request.post(stack.url + '/api/register/password', {
      data: { name: 'Perf lifter', password: 'test-only perf password' },
    })
    expect(registered.ok(), await registered.text()).toBeTruthy()
    const write = await context.request.put(stack.url + '/api/data', {
      data: { baseRev: 0, stamped: true, state: seedState() },
    })
    expect(write.ok(), await write.text()).toBeTruthy()
    await watchInteractions(page)

    // Startup, three times: the first fills the HTTP cache and the service worker, like a returning visit.
    const starts: number[] = []
    for (let i = 0; i < 3; i++) {
      await page.goto(stack.url + '/#/home')
      await expect(page.locator('#app .page').first()).toBeVisible()
      starts.push(await page.evaluate(() => performance.now()))
    }
    result.startupMs = starts

    // A running workout: tick every set of the routine.
    await page.goto(stack.url + '/#/workout')
    await page.getByText('Perf day', { exact: true }).first().click()
    const noWeighIn = page.getByRole('button', { name: 'Start without weighing in' })
    if (await noWeighIn.isVisible().catch(() => false)) await noWeighIn.click()
    await expect(page.getByTestId('workout-list')).toBeVisible()
    await takeEvents(page)
    const boxes = page.getByRole('checkbox', { name: /^set \d+ done\b/i })
    const n = Math.min(await boxes.count(), 12)
    for (let i = 0; i < n; i++) await boxes.nth(i).click()
    await page.waitForTimeout(300)
    result.tickSets = summary(await takeEvents(page))

    // The exercise picker, opened from Library's search, typed into.
    await page.goto(stack.url + '/#/library')
    const search = page.getByRole('searchbox').or(page.getByPlaceholder(/search/i)).first()
    await expect(search).toBeVisible()
    await takeEvents(page)
    await search.click()
    await search.pressSequentially('bench press', { delay: 60 })
    await page.waitForTimeout(500)
    result.librarySearch = summary(await takeEvents(page))

    console.log('PERF', JSON.stringify(result))
    if (process.env.PERF_OUT) writeFileSync(process.env.PERF_OUT, JSON.stringify(result, null, 2))
  } finally {
    await stack.stop()
  }
})
