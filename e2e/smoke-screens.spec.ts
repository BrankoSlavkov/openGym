import { expect } from '@playwright/test'
import { button, enter, heading, tab, test } from './smoke-fixture.ts'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

test('phone tabs, subordinate screens and hash history', async ({ app, page }) => {
  await app.open('/home')
  await expect(button(page, 'Settings')).toBeVisible()
  await tab(page, 'Plan').click()
  await expect(heading(page, 'Plan')).toBeVisible()
  await button(page, 'Plan options').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page).toHaveURL(/#\/plan$/)

  await tab(page, 'Start').click()
  await expect(heading(page, 'Start workout')).toBeVisible()
  await tab(page, 'Exercises').click()
  await expect(heading(page, 'Exercises')).toBeVisible()
  await button(page, 'By muscle').click()
  await expect(heading(page, 'Explore muscles')).toBeVisible()
  await page.goBack()
  await expect(heading(page, 'Exercises')).toBeVisible()
  await page.goForward()
  await expect(heading(page, 'Explore muscles')).toBeVisible()

  await tab(page, 'Stats').click()
  await expect(heading(page, 'Stats')).toBeVisible()
  await button(page, 'History').click()
  await expect(heading(page, 'History')).toBeVisible()
  await button(page.locator('main, .page'), 'Stats').click()
  await expect(heading(page, 'Stats')).toBeVisible()
  for (const [row, title] of [
    ['Body measurements', 'Body measurements'],
    ['Journal', 'Journal'],
    ['Tools', 'Tools'],
  ]) {
    await page.getByText(row, { exact: true }).click()
    await expect(heading(page, title)).toBeVisible()
    await page.goBack()
    await expect(heading(page, 'Stats')).toBeVisible()
  }
  await tab(page, 'Home').click()
  await expect(button(page, 'Settings')).toBeVisible()
  await tab(page, 'Stats').click()
  await page.getByText('Body measurements', { exact: true }).click()
  await page.reload()
  await expect(page).toHaveURL(/#\/measurements$/)
  await expect(heading(page, 'Body measurements')).toBeVisible()
})

test('weigh-in and measurement check-in render charts', async ({ app, page }) => {
  const previousDays = [7, 3].map((days) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10))
  await app.seed({
    workouts: previousDays.map((d, index) => ({
      id: 'previous-' + index,
      name: 'Previous training',
      d,
      start: Date.parse(d + 'T12:00:00Z'),
      end: Date.parse(d + 'T12:30:00Z'),
      entries: [{ id: '0025', sets: [{ w: 30 + index * 5, r: 5, done: true }] }],
    })),
  })
  await app.open('/home')
  await button(page, 'Log').click()
  const sheet = page.getByRole('dialog')
  await enter(sheet.getByRole('textbox', { name: 'Weight (kg)', exact: true }), '71.6')
  await button(sheet, 'Save').click()
  await expect(page.getByText('Weight saved')).toBeVisible()
  await expect(page.locator('.chart svg').first()).toBeVisible()

  await tab(page, 'Stats').click()
  await expect(heading(page, 'Stats')).toBeVisible()
  const progress = page.locator('.card').filter({ has: page.getByRole('heading', { name: 'Exercise progress' }) })
  await expect(progress.locator('.chart svg')).toBeVisible()
  await page.getByText('Body measurements', { exact: true }).click()
  await button(page, 'Log').click()
  await enter(sheet.getByLabel(/^Waist/), '83')
  await sheet.getByLabel('Note', { exact: true }).fill('Morning check-in')
  await button(sheet, 'Save').click()
  await expect(page.getByText('Measurements saved')).toBeVisible()
  await expect(page.locator('.chart svg')).toBeVisible()
  await expect.poll(app.state).toMatchObject({
    bodyweight: [expect.objectContaining({ w: 71.6 })],
    measurements: [expect.objectContaining({ note: 'Morning check-in' })],
  })
})

test('settings root, search, preferences and exports', async ({ app, page }) => {
  test.setTimeout(60_000)
  await app.seed({
    routines: [{ id: 'preferences', name: 'Layout check', ex: [{ id: '0025', sets: 1, reps: 5, weight: 40 }] }],
    previewStart: false,
  })
  await app.open('/home')
  await button(page, 'Settings').click()
  const settings = heading(page, 'Settings')
  await expect(settings).toBeVisible()

  for (const [title, content] of [
    ['Workout', 'Layout'],
    ['Timer alerts', 'Play a sound'],
    ['Plan & schedule', 'Week starts on'],
    ['Reminders', 'Notifications'],
    ['Units', 'Weight unit'],
    ['Equipment', 'Plates'],
    ['Look & Home', 'Theme'],
    ['Modules', 'Start from'],
    ['Connections', 'Calendar feed'],
    ['Data & backup', 'Export backup (JSON)'],
    ['About & updates', 'Version'],
  ]) {
    await page
      .getByRole('button')
      .filter({ has: page.getByText(title, { exact: true }) })
      .click()
    await expect(heading(page, title)).toBeVisible()
    await expect(page.getByText(content, { exact: true })).toBeVisible()
    await button(page, 'Settings').click()
    await expect(settings).toBeVisible()
  }

  await button(page, /Account, devices and sync/).click()
  await expect(heading(page, 'Account')).toBeVisible()
  await expect(page.getByText('Sign out', { exact: true })).toBeVisible()
  await button(page, 'Settings').click()
  const search = page.getByLabel('Search settings', { exact: true })
  for (const [term, title, back, content] of [
    ['Weight unit', 'Units', 'Settings', 'Weight unit'],
    ['Theme', 'Look & Home', 'Settings', 'Theme'],
    ['Layout', 'Workout', 'Settings', 'Layout'],
    ['Timed holds start by themselves', 'Fine-tuning', 'Workout', 'Timed holds start by themselves'],
    ['Voice', 'Voice', 'Timer alerts', 'Pitch'],
    ['API tokens', 'API tokens', 'Connections', 'New token'],
    ['Trainer & gym', 'Trainer & gym', 'Account', 'Add a trainer'],
  ]) {
    await search.fill(term)
    await button(page, new RegExp(`^${term}`))
      .first()
      .click()
    await expect(heading(page, title)).toBeVisible()
    await expect(page.getByText(content, { exact: true })).toBeVisible()
    if (term === 'Weight unit') {
      await button(page, 'lb').click()
      await page.getByRole('dialog').getByText('Convert the numbers', { exact: true }).click()
      await expect(button(page, 'lb')).toHaveAttribute('aria-pressed', 'true')
    }
    if (term === 'Theme') {
      await button(page, 'Light').click()
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    }
    if (term === 'Layout') {
      await button(page, 'List').click()
      await expect(button(page, 'List')).toHaveAttribute('aria-pressed', 'true')
    }
    await button(page, back).click()
    await expect(settings).toBeVisible()
  }

  await search.clear()
  await page.getByText('Data & backup', { exact: true }).click()
  const sheet = page.getByRole('dialog')
  for (const [row, title] of [
    ['Export as spreadsheet (CSV)', 'Export as spreadsheet (CSV)'],
    ['Performance report (PDF)', 'Performance report'],
  ]) {
    await page.getByText(row, { exact: true }).click()
    await expect(heading(sheet, title, 3)).toBeVisible()
    await page.goBack()
    await expect(sheet).toBeHidden()
    await expect(heading(page, 'Data & backup')).toBeVisible()
  }
  await tab(page, 'Home').click()
  await button(page, 'Log').click()
  await expect(sheet.getByRole('textbox', { name: 'Weight (lb)', exact: true })).toBeVisible()
  await page.goBack()
  await expect(sheet).toBeHidden()
  await tab(page, 'Start').click()
  await page.getByText('Layout check', { exact: true }).click()
  await button(page, 'Start without weighing in').click()
  const workout = page.getByTestId('workout-list')
  await expect(workout).toBeVisible()
  await expect(workout.getByRole('textbox', { name: 'Set 1: Weight (lb), Barbell Bench Press' })).toBeVisible()
})
