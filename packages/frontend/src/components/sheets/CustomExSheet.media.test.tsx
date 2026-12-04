import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// The photo, GIF or video of a custom exercise, and its link, in the create/edit form: a picked
// file becomes a MediaRef in the draft (the ingest itself is lib/media-ingest.ts, mocked here —
// its parts have their own tests), Save writes the ref and the cleaned link, Remove takes the
// ref off, a link that is not a web address stops the save, and an edit that leaves the media
// alone keeps it.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSheets } from './sheets-lazy.ts'

const h = vi.hoisted(() => ({
  ingest: null as
    | null
    | import('vite-plus/test').Mock<
        () => Promise<{
          media: {
            kind: string
            hash: string
            mime: string
            size: number
            width: number
            height: number
            poster: { hash: string; mime: string; size: number; width: number; height: number }
            at: number
          }
          blobs: { hash: string; blob: Blob; mime: string }[]
          warnings: never[]
        }>
      >,
}))
vi.mock('../../lib/media-ingest.ts', () => ({
  ingestMediaFile: (...a: Parameters<NonNullable<typeof h.ingest>>) => requiredTestValue(h.ingest)(...a),
}))

import { registerCustom } from '../../lib/exercises.ts'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { createMediaStore, memoryBackend, _setMediaStore, type StoredMedia } from '../../lib/media-store.ts'
import { customExSheet } from '../../sheets.ts'
import type { CustomExercise } from '../../lib/domain-types.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../../test-mount.ts'
import { sheetNode } from './top-sheet.test-util.ts'

beforeAll(() => loadSheets())

const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const HASH = 'a'.repeat(64)
const POSTER = 'b'.repeat(64)
const REF = {
  kind: 'image',
  hash: HASH,
  mime: 'image/webp',
  size: 204800,
  width: 1600,
  height: 1200,
  poster: { hash: POSTER, mime: 'image/webp', size: 20480, width: 480, height: 360 },
  at: 1727000000000,
} satisfies import('../../lib/domain-types.ts').MediaRef

function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
function type(el: HTMLInputElement | null, value: string) {
  requiredTestValue(
    requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set,
  ).call(el, value)
  requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
}
const click = (host: HTMLDivElement, sel: string, text: string) => {
  const el = [...host.querySelectorAll<HTMLElement>(sel)].find((e) => e.textContent.trim() === text)
  if (!el) throw new Error(`nothing with text "${text}"`)
  void interact(() => el.click())
}
const settle = async () => {
  for (let i = 0; i < 6; i++)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
}
// The picked file goes through a dynamic import of the ingest; a busy run needs more than a
// fixed number of ticks, so this waits for the form to stop being busy.
async function pick(form: HTMLDivElement, file = new File(['x'], 'IMG_0042.HEIC', { type: 'image/heic' })) {
  const input = form.querySelector<HTMLInputElement>('input[type="file"]')
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  interact(() => {
    requiredTestValue(input).dispatchEvent(new Event('change', { bubbles: true }))
  })
  const end = Date.now() + 4000
  const busy = () => form.textContent.includes('Loading…') || !requiredTestValue(h.ingest).mock.calls.length
  while (busy() && Date.now() < end)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 10))
    })
  await settle()
}
const custom = (over: Partial<CustomExercise> = {}): CustomExercise => ({
  id: 'cm1',
  n: 'Sandbag carry',
  bp: 'back',
  eq: 'barbell',
  custom: true,
  desc: '',
  tg: '',
  sm: [],
  primaries: [],
  secondaries: [],
  muscleGroups: [],
  ...over,
})
function seed(ex: CustomExercise) {
  useStore.setState((s) => ({ S: { ...s.S, customEx: [ex] } }))
  registerCustom([ex])
}

let media: ReturnType<typeof createMediaStore>
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: structuredClone(DEF), user: null, config: null })
  registerCustom([])
  document.body.innerHTML = ''
  media = createMediaStore(
    { ...memoryBackend(), persistent: true, name: 'test' },
    { objectURL: { createObjectURL: () => 'blob:t/1', revokeObjectURL(this: void) {} } },
  )
  _setMediaStore(media)
  h.ingest = vi.fn(async () => ({
    media: REF,
    blobs: [
      { hash: HASH, blob: new Blob(['main']), mime: 'image/webp' },
      { hash: POSTER, blob: new Blob(['poster']), mime: 'image/webp' },
    ],
    warnings: [],
  }))
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
  _setMediaStore(null)
  registerCustom([])
})

describe('custom exercise photo, GIF or video, and link', () => {
  it('asks for images and videos, nothing more specific', () => {
    customExSheet(null)
    const form = renderTop()
    expect(requiredTestValue(form.querySelector<HTMLInputElement>('input[type="file"]')).getAttribute('accept')).toBe(
      'image/*,video/*',
    )
  })

  it('a picked file shows in the form, and Create saves its ref and the cleaned link — never the file name', async () => {
    customExSheet(null)
    const form = renderTop()
    interact(() => type(form.querySelector<HTMLInputElement>('input.input'), 'Sandbag carry'))
    click(form, '.chip', 'back')
    click(form, '.chip', 'barbell')
    await pick(form)
    expect(h.ingest).toHaveBeenCalledTimes(1)
    expect(form.querySelector<HTMLElement>('.cmf-thumb')).toBeTruthy()
    expect(form.textContent).toContain('0.2 MB')
    expect(form.textContent).toContain('Change')
    // The files are in the local store, waiting for the server, before the form is even saved.
    expect(
      [...media.pendingNow()].sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)),
    ).toEqual([HASH, POSTER])
    interact(() => type(form.querySelector<HTMLInputElement>('input[type="url"]'), '  youtu.be/dQw4w9WgXcQ '))
    click(form, 'button', 'Create exercise')
    const c = S().customEx.find((x) => x.n === 'Sandbag carry')
    expect(requiredTestValue(c).media).toEqual(REF)
    expect(requiredTestValue(c).url).toBe('https://youtu.be/dQw4w9WgXcQ')
    expect(JSON.stringify(S())).not.toContain('IMG_0042')
  })

  it("holds the draft's files out of the local clean-up while the form is open", async () => {
    customExSheet(null)
    const form = renderTop()
    await pick(form)
    expect(media.isHeld(HASH)).toBe(true)
    expect(media.isHeld(POSTER)).toBe(true)
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
    expect(media.isHeld(HASH)).toBe(false)
    expect(media.isHeld(POSTER)).toBe(false)
  })

  it('Remove takes the photo off on save', async () => {
    seed(custom({ media: REF }))
    customExSheet(S().customEx[0])
    const form = renderTop()
    await settle()
    interact(() => {
      requiredTestValue(form.querySelector<HTMLButtonElement>('button[aria-label$=": Remove"]')).click()
    })
    expect(form.querySelector<HTMLElement>('.cmf-thumb')).toBeNull()
    click(form, 'button', 'Save')
    expect(S().customEx[0].media).toBeUndefined()
  })

  it('a link that is not a web address says so and saves nothing', () => {
    seed(custom({ url: 'https://exrx.net/a' }))
    customExSheet(S().customEx[0])
    const form = renderTop()
    interact(() => type(form.querySelector<HTMLInputElement>('input[type="url"]'), 'javascript:alert(1)'))
    click(form, 'button', 'Save')
    expect(useUI.getState().toastMsg).toBe('That link is not a web address')
    expect(S().customEx[0].url).toBe('https://exrx.net/a')
    expect(useUI.getState().sheets).toHaveLength(1) // the form stays open with the edit
  })

  it('an edit that leaves the media alone keeps it; an empty link field removes the link', () => {
    seed(custom({ media: REF, url: 'https://exrx.net/a' }))
    customExSheet(S().customEx[0])
    const form = renderTop()
    interact(() => type(form.querySelector<HTMLInputElement>('input.input'), 'Sandbag carry, heavy'))
    interact(() => type(form.querySelector<HTMLInputElement>('input[type="url"]'), ''))
    click(form, 'button', 'Save')
    expect(S().customEx[0]).toMatchObject({ n: 'Sandbag carry, heavy', media: REF })
    expect(S().customEx[0].url).toBeUndefined()
  })

  it('an edit that leaves the media alone keeps a ref this version cannot read (a newer app wrote it)', () => {
    const future: import('../../lib/domain-types.ts').MediaRef = {
      ...REF,
      kind: 'video',
      mime: 'video/mp4',
      codec: 'vvc1' as unknown as import('../../lib/domain-types.ts').MediaRef['codec'],
      dur: 12,
    }
    seed(custom({ media: future }))
    customExSheet(S().customEx[0])
    const form = renderTop()
    interact(() => type(form.querySelector<HTMLInputElement>('input.input'), 'Sandbag carry, renamed'))
    click(form, 'button', 'Save')
    expect(S().customEx[0]).toMatchObject({ n: 'Sandbag carry, renamed', media: future })
  })

  it('a refused file becomes the sentence for it, and the draft stays as it was', async () => {
    h.ingest = vi.fn(async () => {
      throw Object.assign(new Error('too-large'), { code: 'too-large', mb: 40 })
    })
    customExSheet(null)
    const form = renderTop()
    await pick(form)
    expect(useUI.getState().toastMsg).toBe('That file is too big. Max 40 MB.')
    expect(form.querySelector<HTMLElement>('.cmf-thumb')).toBeNull()
  })

  it('a device with no room for the file says so, rather than that the file cannot be read', async () => {
    media.put = vi.fn(async () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    })
    customExSheet(null)
    const form = renderTop()
    await pick(form)
    expect(useUI.getState().toastMsg).toBe('There is no room left on this device for that file.')
    expect(form.querySelector<HTMLElement>('.cmf-thumb')).toBeNull()
  })

  it('says a guest keeps it on this device only, and hides Add on a server that stores no media', async () => {
    customExSheet(null)
    let form = renderTop()
    await settle()
    expect(form.textContent).toContain('Kept on this device only')
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
    useUI.setState({ sheets: [] })
    useStore.setState({ user: { id: 'u1', name: 'A' }, config: { invite_only: false } })
    customExSheet(null)
    form = renderTop()
    await settle()
    expect(form.textContent).toContain('Your server does not store photos and videos yet.')
    expect([...form.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Add')).toBe(false)
    expect(form.querySelector<HTMLInputElement>('input[type="url"]')).toBeTruthy() // the link still works
    // A guest in the browser is on that same server: what it picked would never reach it either.
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
    useUI.setState({ sheets: [] })
    useStore.setState({ user: null, config: { invite_only: false, allow_guest: true } })
    customExSheet(null)
    form = renderTop()
    await settle()
    expect(form.textContent).toContain('Your server does not store photos and videos yet.')
    expect([...form.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Add')).toBe(false)
  })

  it('where this browser cannot keep files, Add is there but off, and says why', async () => {
    const blocked = createMediaStore({ ...memoryBackend(), name: 'idb', persistent: true, open: async () => false })
    _setMediaStore(blocked)
    customExSheet(null)
    const form = renderTop()
    await settle()
    expect(form.textContent).toContain('This browser cannot store photos or videos here.')
    const add = [...form.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Add')
    expect(requiredTestValue(add).disabled).toBe(true)
  })
})
