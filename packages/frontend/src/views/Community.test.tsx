/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { query } from '@solidjs/router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { buttonIn as btn, mountTopSheet, typeInto, unmountAll } from '../components/sheets/top-sheet.test-util.ts'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import type { SharedItem } from '../generated/models/index.ts'
import Community from './Community.solid.tsx'

const mocks = vi.hoisted(() => ({
  toasts: [] as string[],
  calls: [] as [string, string, unknown][],
  items: [] as SharedItem[],
  next: null as string | null,
  detail: undefined as SharedItem | undefined,
  media: undefined as Blob | undefined,
}))
vi.mock('../lib/api.ts', () => ({
  appBase: () => '/',
  remoteAuth: () => null,
  pushState: vi.fn(),
  apiBlob: vi.fn(async () => {
    if (!mocks.media) throw new Error('no shared file')
    return mocks.media
  }),
  api: vi.fn(async (path: string, opts?: RequestInit) => {
    mocks.calls.push([opts?.method || 'GET', path, typeof opts?.body === 'string' ? JSON.parse(opts.body) : null])
    if (path.startsWith('/api/shared?')) {
      const params = new URLSearchParams(path.split('?')[1])
      return { items: params.has('cursor') ? [] : mocks.items, next: params.has('cursor') ? null : mocks.next }
    }
    if (path.endsWith('/import')) {
      const item = requiredTestValue(mocks.items[0])
      return {
        type: item.type,
        payload: item.payload,
        media: [],
        origin: { kind: 'library', id: item.id, by: 'Anna', at: 1 },
      }
    }
    if (path === '/api/shared') return { id: 's_new', status: 'live' }
    return { item: mocks.detail }
  }),
}))

const H = 'a'.repeat(64)
const sound = {
  id: 's_aaaaaaaaaaaaaaaa',
  type: 'sound',
  title: 'Big gong',
  desc: '',
  lang: 'en',
  status: 'live' as const,
  version: 1,
  rev: 1,
  at: new Date(2026, 10, 3, 12).getTime(),
  createdAt: 1,
  stats: { imports: 12 },
  by: { id: 'u_anna', name: 'Anna', avatar: null },
  payload: {
    name: 'Big gong',
    m: { kind: 'audio' as const, at: 1, hash: H, mime: 'audio/wav' as const, size: 100, width: 1, height: 1, dur: 1.2 },
  },
}
const CONFIG = {
  shared: {
    types: ['sound', 'exercise', 'tip', 'avatar'],
    review: false,
    consent: { kind: 'library', v: 1, hash: 'h' },
  },
}

let host: HTMLDivElement
let root: TestRoot
const mounted: TestRoot[] = []
beforeEach(() => {
  useStore.setState({
    S: {
      ...structuredClone(DEF),
      unit: 'kg',
      sounds: [{ id: 'mine', name: 'My clap', m: { ...sound.payload.m, hash: 'b'.repeat(64) } }],
    },
    user: { id: 'u_ben', name: 'Ben' },
    config: CONFIG,
  })
  useUI.setState({ sheets: [], toast: (msg: string) => void mocks.toasts.push(msg) })
  query.clear()
  mocks.items = [sound]
  mocks.toasts = []
  mocks.calls = []
  mocks.next = null
  mocks.detail = undefined
  mocks.media = undefined
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  mounted.push(root)
})
afterEach(() => {
  unmountAll(mounted)
  document.body.innerHTML = ''
})
const flush = () => interactAsync(() => new Promise((r) => setTimeout(r, 20)))
const mount = async () => {
  interact(() => root.render(() => <Community />))
  await flush()
}
const sheet = async () => {
  const mountedSheet = mountTopSheet(mounted)
  await flush()
  return mountedSheet
}

describe('Community', () => {
  it('a guest or a phone on its own gets a line, not a dead button', async () => {
    useStore.setState({ user: null })
    await mount()
    expect(host.textContent).toContain('Sharing works once you are connected to a server.')
    expect(mocks.calls).toHaveLength(0)
  })
  it('a server without a library says so', async () => {
    useStore.setState({ config: {} })
    await mount()
    expect(host.textContent).toContain('This server has no community library.')
  })
  it('every card says who shared it and when', async () => {
    await mount()
    expect(mocks.calls[0][1]).toMatch(/type=exercise.*sort=new/)
    const card = host.querySelector<HTMLElement>('.com-card')
    expect(requiredTestValue(card).textContent).toContain('Big gong')
    expect(requiredTestValue(requiredTestValue(card).querySelector<HTMLElement>('.com-by')).textContent).toMatch(
      /by Anna · 3 Nov/,
    )
    expect(requiredTestValue(card).textContent).toContain('12× taken')
  })
  it('Get copies it into the profile, with where it came from', async () => {
    await mount()
    await interactAsync(() => requiredTestValue(btn(host, 'Get')).click())
    await flush()
    expect(mocks.calls.some((c) => c[1] === `/api/shared/${sound.id}/import`)).toBe(true)
    expect(useStore.getState().S.sounds?.find((s) => s.origin?.id === sound.id)?.origin?.by).toBe('Anna')
    expect(host.textContent).toContain('In yours')
    expect(mocks.toasts.at(-1)).toMatch(/Got it/)
  })
  it('a copy you already hold says so instead of Get', async () => {
    useStore.getState().update(
      (s) =>
        s.sounds?.push({
          id: 'x',
          name: 'Big gong',
          m: sound.payload.m,
          origin: { kind: 'library', id: sound.id, by: 'Anna', at: 1 },
        }),
      false,
    )
    await mount()
    expect(btn(host, 'Get')).toBeUndefined()
    expect(host.textContent).toContain('In yours')
  })
  it('sharing asks per item: public to the server, and the tick that it is yours', async () => {
    mocks.items = []
    await mount()
    expect(host.textContent).toContain('Nothing here yet. Be the first to share something.')
    await interactAsync(() => requiredTestValue(btn(host, 'Share yours')).click())
    const list = await sheet()
    await interactAsync(() =>
      requiredTestValue(
        [...list.querySelectorAll<HTMLElement>('.chip')].find((b) => b.textContent === 'Sounds'),
      ).click(),
    )
    await flush()
    await interactAsync(() => requiredTestValue(btn(list, 'Share')).click())
    const consent = await sheet()
    expect(consent.textContent).toContain('This is public to everyone on this server')
    expect(consent.textContent).toContain('licensed and can never be shared')
    const go = btn(consent, 'Share it')
    expect(requiredTestValue(go).disabled).toBe(true)
    await interactAsync(() => requiredTestValue(consent.querySelector<HTMLElement>('[role="checkbox"]')).click())
    expect(requiredTestValue(btn(consent, 'Share it')).disabled).toBe(false)
    await interactAsync(() => requiredTestValue(btn(consent, 'Share it')).click())
    await flush()
    const post = mocks.calls.find((c) => c[0] === 'POST' && c[1] === '/api/shared')
    expect(requiredTestValue(post)[2]).toMatchObject({
      type: 'sound',
      src: 'sound:mine',
      title: 'My clap',
      consent: { v: 1, hash: 'h', own: true },
    })
    expect(mocks.toasts.at(-1)).toBe('Shared. Your gym thanks you.')
  })

  it('keeps the selected kind when the server config refreshes', async () => {
    await mount()
    const sounds = requiredTestValue(btn(host, 'Sounds'))
    interact(() => sounds.click())
    await flush()
    interact(() => useStore.setState({ config: { shared: { ...CONFIG.shared, review: true } } }))
    await flush()
    expect(sounds.getAttribute('aria-selected')).toBe('true')
    expect(mocks.calls.at(-1)?.[1]).toContain('type=sound')
  })

  it('keeps the first page while loading more and submits the debounced search', async () => {
    mocks.next = 'page2'
    await mount()
    interact(() => requiredTestValue(btn(host, 'Show more')).click())
    await flush()
    expect(mocks.calls.some((c) => c[1].includes('cursor=page2'))).toBe(true)
    expect(host.textContent).toContain('Big gong')
    expect(btn(host, 'Show more')).toBeUndefined()

    const search = host.querySelector<HTMLInputElement>('[aria-label="Search"]')
    interact(() => typeInto(search, 'g'))
    interact(() => typeInto(search, ' gong '))
    await interactAsync(() => new Promise((r) => setTimeout(r, 280)))
    const searches = mocks.calls.filter(([, path]) => new URLSearchParams(path.split('?')[1]).has('q'))
    expect(searches).toHaveLength(1)
    expect(searches[0]?.[1]).toContain('q=gong')
  })

  it('opens the full item and submits a report with the selected reason and note', async () => {
    const desc = 'A description from the detail query'
    mocks.detail = { ...sound, desc }
    await mount()
    interact(() => requiredTestValue(host.querySelector<HTMLButtonElement>('.tap-main')).click())
    const item = await sheet()
    expect(item.textContent).toContain(desc)
    interact(() => requiredTestValue(btn(item, 'Report')).click())
    const report = await sheet()
    expect(requiredTestValue(btn(report, 'Send report')).disabled).toBe(true)
    interact(() => {
      requiredTestValue(btn(report, 'Spam')).click()
      typeInto(report.querySelector('[aria-label="Note"]'), 'Repeated listing')
    })
    interact(() => requiredTestValue(btn(report, 'Send report')).click())
    await flush()
    expect(mocks.calls).toContainEqual([
      'POST',
      `/api/shared/${sound.id}/report`,
      { reason: 'spam', note: 'Repeated listing' },
    ])
    expect(mocks.toasts.at(-1)).toBe('Thanks. An admin will take a look.')
  })

  it('loads shared media with its expected size and releases the object URL on unmount', async () => {
    mocks.media = new Blob(['gong'], { type: 'audio/wav' })
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    try {
      await mount()
      expect(requiredTestValue(host.querySelector<HTMLButtonElement>('[aria-label="Play"]')).disabled).toBe(false)
      const { apiBlob } = await import('../lib/api.ts')
      expect(apiBlob).toHaveBeenCalledWith(`/api/shared/media/${H}`, expect.objectContaining({ expectSize: 100 }))
      interact(() => root.unmount())
      expect(revoke).toHaveBeenCalledWith(expect.stringMatching(/^blob:/))
    } finally {
      revoke.mockRestore()
    }
  })
})
