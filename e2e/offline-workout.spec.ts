import { expect, test } from '@playwright/test'
import { startStack } from './stack.ts'

test('an offline workout survives reconnect and syncs once', async ({ page, context }) => {
  test.setTimeout(90_000)
  const stack = await startStack()
  try {
    const registered = await context.request.post(stack.url + '/api/register/password', {
      data: { name: 'Offline lifter', password: 'test-only workout password' },
    })
    expect(registered.ok(), await registered.text()).toBeTruthy()

    const write = await context.request.put(stack.url + '/api/data', {
      data: {
        baseRev: 0,
        stamped: true,
        state: {
          routines: [{ id: 'smoke', name: 'Offline training', ex: [{ id: '0001', sets: 1, reps: 5, weight: 20 }] }],
          workouts: [],
          workoutView: 'list',
          previewStart: false,
        },
      },
    })
    expect(write.ok(), await write.text()).toBeTruthy()
    const read = async () => {
      const response = await context.request.get(stack.url + '/api/data')
      expect(response.ok()).toBeTruthy()
      return response.json()
    }
    const initial = await read()
    await page.goto(stack.url + '/#/workout')
    await expect(page.getByText('Offline training', { exact: true })).toBeVisible()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)

    const saved: string[] = []
    page.on('response', response => {
      const request = response.request()
      if (request.method() !== 'PUT' || new URL(response.url()).pathname !== '/api/data' || !response.ok()) return
      for (const workout of request.postDataJSON()?.state?.workouts ?? []) saved.push(workout.id)
    })

    await context.setOffline(true)
    await page.getByText('Offline training', { exact: true }).click()
    await page.getByRole('button', { name: 'Start without weighing in' }).click()
    await expect(page.getByTestId('workout-list')).toBeVisible()
    await page.getByRole('checkbox', { name: /^set 1 done\b/i }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Finish workout', exact: true }).click()
    await expect(page.getByTestId('workout-list')).toHaveCount(0)
    expect((await read()).state.workouts).toEqual([])

    await context.setOffline(false)
    await expect.poll(async () => (await read()).state.workouts.length).toBe(1)
    const synced = await read()
    const workout = synced.state.workouts[0]
    expect(workout.id).toBeTruthy()
    expect(workout.entries[0].sets[0].done).toBeTruthy()
    expect(synced.rev).toBe(initial.rev + 1)
    await expect.poll(() => saved).toEqual([workout.id])

    const refresh = page.waitForResponse(response => response.ok()
      && response.request().method() === 'GET' && /^\/api\/data(?:\/rev)?$/.test(new URL(response.url()).pathname))
    await page.goto(stack.url + '/#/workout')
    await page.reload()
    await refresh
    await expect(page.getByRole('heading', { name: 'Start workout' })).toBeVisible()
    const afterReload = await read()
    expect(afterReload.rev).toBe(synced.rev)
    expect(afterReload.state.workouts.map((row: { id: string }) => row.id)).toEqual([workout.id])
    expect(saved).toEqual([workout.id])
  } finally {
    await stack.stop()
  }
})
