import { expect, type Page } from '@playwright/test'
import { button, enter, heading, pickExercise, tab, test } from './smoke-fixture.ts'

const bench = 'barbell bench press'
const squat = 'barbell full squat'
const routine = 'Browser strength routine'

test('build, configure and reorder a routine in Plan', async ({ app, page }) => {
  test.setTimeout(60_000)
  await app.open('/home')
  await tab(page, 'Plan').click()
  await button(page, 'Routines').click()
  await button(page, 'New routine').click()
  await page.getByLabel('Routine name', { exact: true }).fill(routine)
  await button(page, 'Add exercise').click()
  await pickExercise(page, bench, 'chest')
  const sheet = page.getByRole('dialog')
  await enter(sheet.getByLabel('Sets', { exact: true }), '3')
  await enter(sheet.getByLabel('Reps', { exact: true }), '6')
  await enter(sheet.getByLabel(/^Weight \(kg\)$/), '45')
  await button(sheet, 'Add to routine').click()
  await expect(heading(sheet, 'Add exercise', 3)).toBeVisible()
  await button(sheet, 'All').click()
  await pickExercise(page, squat)
  await button(sheet, 'Add to routine').click()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await page.getByText(/^barbell bench press$/i).click()
  await enter(sheet.getByLabel('Reps', { exact: true }), '7')
  await button(sheet, 'Save').click()
  await expect(sheet).toBeHidden()
  await button(page, 'Move Barbell Full Squat up').click()
  await button(page.locator('.page'), 'Plan').click()
  await expect(page.getByText(routine, { exact: true })).toBeVisible()
  await expect.poll(app.state).toMatchObject({
    routines: [
      {
        name: routine,
        ex: [
          expect.objectContaining({ id: '0043' }),
          expect.objectContaining({ id: '0025', sets: 3, reps: 7, weight: 45 }),
        ],
      },
    ],
  })
})

function setDone(page: Page, row: number, exercise?: string) {
  return page.getByRole('checkbox', {
    name: exercise ? `Set ${row} done, ${exercise}` : `Set ${row} done`,
    exact: true,
  })
}

async function changeLayout(page: Page, layout: string) {
  const sheet = page.getByRole('dialog')
  await button(page, 'Workout options').click()
  await sheet.getByText('Layout', { exact: true }).click()
  await sheet.getByText(layout, { exact: true }).click()
  await expect(sheet).toBeHidden()
}

async function skipRest(page: Page) {
  const skip = button(page, 'Skip')
  await expect(skip).toBeVisible()
  await skip.click()
  await expect(skip).toBeHidden()
}

test('complete a workout across List, Cards and Focus, then edit its history', async ({ app, page }) => {
  test.setTimeout(90_000)
  await app.seed({
    routines: [
      {
        id: 'workout',
        name: routine,
        ex: [
          { id: '0025', sets: 3, reps: 5, weight: 40, restSec: 90 },
          { id: '0463', sets: 1, sec: 30, weight: 0, mode: 'time' },
        ],
      },
    ],
    workouts: [],
    workoutView: 'list',
    previewStart: false,
    effort: 'rir',
  })
  await app.open('/workout')
  await page.getByText(routine, { exact: true }).click()
  await button(page, 'Start without weighing in').click()
  const list = page.getByTestId('workout-list')
  const sheet = page.getByRole('dialog')
  await expect(list).toBeVisible()
  const weight = page.getByRole('textbox', { name: 'Set 1: Weight (kg), Barbell Bench Press', exact: true })
  await enter(weight, '42.5')
  const menu = button(page, /^Set 1, Barbell Bench Press$/i)
  await menu.click()
  await sheet.getByText('Note', { exact: true }).click()
  await sheet.getByLabel('Set note').fill('Paused at the chest')
  await button(sheet, 'Save').click()
  await menu.click()
  await button(sheet, /^More /).click()
  await sheet.getByText('Colour tag', { exact: true }).click()
  await button(sheet, /blue/i).click()

  await setDone(page, 1, 'Barbell Bench Press').click()
  await expect(setDone(page, 1, 'Barbell Bench Press')).toBeChecked()
  await skipRest(page)
  const effort = button(page, 'Set 1: RIR, Barbell Bench Press')
  await effort.click()
  await button(sheet, /^2\b/).click()
  await expect(effort).toHaveText('2')

  await changeLayout(page, 'Cards')
  await expect(list).toBeHidden()
  await setDone(page, 2).click()
  await expect(setDone(page, 2)).toBeChecked()
  await skipRest(page)

  await changeLayout(page, 'Focus')
  await button(page, 'Complete set').click()
  await skipRest(page)
  await changeLayout(page, 'List')

  await button(page, 'More, Barbell Bench Press').click()
  await button(sheet, /^More /).click()
  await sheet.getByText('Make superset with next', { exact: true }).click()
  await button(page, /Unpair/i).click()
  await expect(button(page, /Unpair/i)).toBeHidden()

  await button(page, 'Workout options').click()
  await sheet.getByText('Add exercise', { exact: true }).click()
  await pickExercise(page, 'dumbbell lateral raise')
  await button(sheet, 'Add to this workout').click()
  await expect(heading(sheet, 'Add exercise', 3)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await button(page, 'More, Dumbbell Lateral Raise').click()
  await sheet.getByText('Remove exercise', { exact: true }).click()
  await button(sheet, 'Remove').click()
  await expect(button(page, 'More, Dumbbell Lateral Raise')).toBeHidden()

  await button(page, 'Minimize').click()
  await expect(button(page, 'Settings')).toBeVisible()
  await tab(page, 'Resume').click()
  await expect(list).toBeVisible()
  await page.reload()
  await expect(list).toBeVisible()
  await expect(page.getByText('Paused at the chest', { exact: true })).toBeVisible()

  await button(page, /Start set.*Front Plank/i).click()
  await button(page, 'Done').click()
  await button(sheet, 'Finish workout').click()
  await expect(list).toBeHidden()
  await button(sheet, 'Close').click()
  await expect.poll(app.state).toMatchObject({
    workouts: [
      {
        entries: [
          {
            id: '0025',
            sets: [
              { done: true, w: 42.5, r: 5, rir: 2, tag: 'blue', note: 'Paused at the chest' },
              { done: true },
              { done: true },
            ],
          },
          { id: '0463', sets: [{ done: true }] },
        ],
      },
    ],
  })

  await tab(page, 'Stats').click()
  await heading(page, 'Stats').waitFor()
  await button(page, 'History').click()
  await page.getByText(routine, { exact: true }).click()
  await expect(sheet.getByText(/42\.5/).first()).toBeVisible()
  await button(sheet, 'Edit workout').click()
  await expect(list).toBeVisible()
  await enter(page.getByRole('textbox', { name: 'Set 1: Reps, Barbell Bench Press', exact: true }), '7')
  await button(page, 'Save changes')
    .filter({ hasText: /^Save$/ })
    .click()
  await expect.poll(app.state).toMatchObject({
    workouts: [{ entries: [{ id: '0025', sets: [{ done: true, w: 42.5, r: 7 }, {}, {}] }, { id: '0463' }] }],
  })
})
