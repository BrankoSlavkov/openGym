/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Every sheet gets a history entry so back closes it (modals/sheet-history.ts); the host must push
// and rewind exactly as many as it should, or back leaves the page or a stray entry stays behind.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import Modals from './Modals.solid.tsx'
import {
  closeSheet,
  mountHost,
  popstate,
  setSheets,
  sheet,
  sheetIds,
  sheets,
  unmountHost,
  type Mounted,
} from './modals/modals.test-util.ts'

let m: Mounted | null = null

beforeEach(async () => {
  m = await mountHost((root) => root.render(() => <Modals />))
})
afterEach(async () => {
  await unmountHost(m)
  m = null
})

const pushState = () => m!.pushState
const go = () => m!.go

describe('Modals sheet history accounting', () => {
  it('does not rewind a real page after back spends a locked FinishSummary entry', async () => {
    const confirm = sheet('confirm')
    const summary = sheet('summary', { locked: true })

    await setSheets([confirm])
    expect(pushState()).toHaveBeenCalledTimes(1)

    // ConfirmDialog closes and FinishSummary opens in the same batch: length remains one,
    // so the existing pushed entry now belongs to the locked summary.
    await setSheets([summary])
    await popstate()
    expect(sheets()).toEqual([summary])

    await closeSheet('summary')
    expect(go()).not.toHaveBeenCalled()
  })

  it('pushes and rewinds the exact number of entries for batched sheets', async () => {
    await setSheets([sheet('one'), sheet('two')])
    expect(pushState()).toHaveBeenCalledTimes(2)

    await setSheets([])
    expect(go()).toHaveBeenCalledTimes(1)
    expect(go()).toHaveBeenCalledWith(-2)
  })

  it('closes stacked sheets one entry at a time on back', async () => {
    await setSheets([sheet('one'), sheet('two')])
    await popstate()

    expect(sheetIds()).toEqual(['one'])
    expect(pushState()).toHaveBeenCalledTimes(2)

    await popstate()
    expect(sheets()).toEqual([])
    expect(go()).not.toHaveBeenCalled()
  })

  it('closes an unlocked sheet on back without rewinding its already-spent entry', async () => {
    await setSheets([sheet('open')])
    await popstate()

    expect(sheets()).toEqual([])
    expect(go()).not.toHaveBeenCalled()
  })

  it('accounts for a moved-on entry even when popstate has no current sheet', async () => {
    await setSheets([sheet('navigating')])
    history.replaceState(null, '', '#/home')
    await setSheets([])
    expect(go()).not.toHaveBeenCalled()

    // This spends the deliberately leaked entry with top === undefined.
    await popstate()

    await setSheets([sheet('locked', { locked: true })])
    await popstate()
    await setSheets([])
    expect(go()).not.toHaveBeenCalled()
  })

  it('numbers its entry one past the page it opened on', async () => {
    history.replaceState({ __TSR_index: 4 }, '', '#/workout')
    await setSheets([sheet('numbered')])
    expect(pushState()).toHaveBeenCalledWith(expect.objectContaining({ openGymSheet: true, __TSR_index: 5 }), '')
  })
})
