import { requiredTestValue } from '../test-required.ts'
/* frontend/src/sw.ts against a stand-in worker environment.
 *
 * The one thing the worker must never do is take the build that is already on the device away
 * without having a working one to put there: its cache is what a home-screen app reopened
 * without a network comes back from. So an install that did not get the shell fails, and the
 * previous build's cache is swept only once this build's shell is in its own. */
import { compileWorker } from '../../scripts/compile-worker.ts'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

type RequestKey = string | URL | { url: string }
interface WorkerResponse { ok?: boolean; status?: number; redirected?: boolean; text?: () => Promise<string>; clone?: () => WorkerResponse; body?: unknown }
type WorkerFetch = (url: string | URL | Request, init?: RequestInit) => Promise<WorkerResponse>
interface WorkerEvent extends Record<string, unknown> { waitUntil: (work: Promise<unknown>) => void; respondWith: (response: WorkerResponse | Promise<WorkerResponse>) => void; _done?: Promise<unknown>; _res?: WorkerResponse | Promise<WorkerResponse> }
let fetchImpl: WorkerFetch = async () => { throw new Error('No network fixture installed') }
const keyOf = (request: RequestKey) => typeof request === 'string' ? request : 'url' in request ? request.url : request.href
class FakeCache {
  readonly m = new Map<string, WorkerResponse>()
  readonly name: string
  constructor(name: string) { this.name = name }
  async put(req: RequestKey, res: WorkerResponse) { this.m.set(keyOf(req), res) }
  async add(u: string | URL | Request) {
    const response = await fetchImpl(u)
    if (!response.ok) throw new Error('add failed ' + u)
    this.m.set(String(u), response)
  }
  async match(req: RequestKey) { return this.m.get(keyOf(req)) }
  keys() { return [...this.m.keys()] }
}
class FakeCaches {
  readonly c = new Map<string, FakeCache>()
  async open(name: string) {
    if (!this.c.has(name)) this.c.set(name, new FakeCache(name))
    return requiredTestValue(this.c.get(name))
  }
  async keys() { return [...this.c.keys()] }
  async delete(name: string) { return this.c.delete(name) }
  async match(req: RequestKey) {
    for (const cache of this.c.values()) { const hit = await cache.match(req); if (hit) return hit }
    return undefined
  }
}
let workerCaches = new FakeCaches()

const CACHE = 'opengym-rt-__BUILD__' // the placeholder the build rewrites (vite.config.js swStamp)
const handlers: Record<string, (event: WorkerEvent) => void> = {}
let skipWaiting = 0

// Run the classic script again for each test so it registers fresh listeners.
// oxlint-disable-next-line typescript/no-implied-eval -- The fixture executes the compiled browser script in an isolated test environment.
const runWorker = new Function('self', 'caches', 'fetch', 'location', await compileWorker())
async function loadSW() {
  for (const k of Object.keys(handlers)) delete handlers[k]
  skipWaiting = 0
  const self = {
    addEventListener: (type: string, fn: (event: WorkerEvent) => void) => {
      handlers[type] = fn
    },
    skipWaiting: () => {
      skipWaiting++
    },
    clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} },
    registration: { getNotifications: async () => [], showNotification: async () => {}, pushManager: {} },
  }
  Object.assign(globalThis, { ["location"]: { origin: 'https://gym.test' } })
  workerCaches = new FakeCaches()
  runWorker(self, workerCaches, (url: string | URL | Request, init?: RequestInit) => fetchImpl(url, init), { origin: 'https://gym.test' })
}
// What waitUntil was handed is what the browser judges the install by, so it is awaited (and its
// rejection is the install failing).
const fire = async (type: string, ev: Record<string, unknown> = {}) => {
  const e: WorkerEvent = {
    ...ev,
    waitUntil: (p: Promise<unknown>) => {
      e._done = p
    },
    respondWith: (p: WorkerResponse | Promise<WorkerResponse>) => {
      e._res = p
    },
  }
  handlers[type](e)
  if (e._done) await e._done
  return e
}
const previousBuild = async () => {
  const old = await workerCaches.open('opengym-rt-oldbuild')
  await old.put('index.html', { ok: true, body: 'the shell already on this device' })
  return old
}
const shellHtml = '<html><head><script src="./assets/index-new.js"></script></head></html>'

beforeEach(() => {
  // The classic worker is evaluated against local ports, so no browser globals need removing.
})

describe('sw.js install and activate', () => {
  it('a precache that cannot reach the server fails the install and keeps the build on the device', async () => {
    await loadSW()
    const old = await previousBuild()
    fetchImpl = async () => {
      throw new Error('network down')
    }

    await expect(fire('install')).rejects.toThrow()
    expect(skipWaiting).toBe(0)

    await fire('activate') // an activate that happens anyway must still leave the old cache alone
    expect(await workerCaches.keys()).toContain('opengym-rt-oldbuild')
    expect(await old.match('index.html')).toBeTruthy()
  })

  it('a redirect to a login page is never cached as the shell', async () => {
    await loadSW()
    await previousBuild()
    fetchImpl = async () => ({
      ok: true,
      status: 200,
      redirected: true,
      text: async () => '<html>sign in</html>',
    })

    await expect(fire('install')).rejects.toThrow()
    expect(skipWaiting).toBe(0)
    expect((await workerCaches.open(CACHE)).keys()).not.toContain('index.html')
    expect(await workerCaches.keys()).toContain('opengym-rt-oldbuild')
  })

  it('a server that is restarting fails the install rather than cache its error page', async () => {
    await loadSW()
    await previousBuild()
    fetchImpl = async () => ({ ok: false, status: 502, redirected: false, text: async () => 'Bad Gateway' })

    await expect(fire('install')).rejects.toThrow()
    expect(await workerCaches.keys()).toContain('opengym-rt-oldbuild')
  })

  it('a chunk that will not cache fails the install, so the build on the device stays', async () => {
    await loadSW()
    const old = await previousBuild()
    fetchImpl = async (u) =>
      String(u as string) === 'index.html'
        ? { ok: true, status: 200, redirected: false, text: async () => shellHtml }
        : { ok: false, status: 404 }

    await expect(fire('install')).rejects.toThrow(/index-new\.js/)
    expect(skipWaiting).toBe(0)
    // The shell is written after its code, so a half-filled cache cannot read as this build.
    expect((await workerCaches.open(CACHE)).keys()).not.toContain('index.html')

    await fire('activate')
    expect(await workerCaches.keys()).toContain('opengym-rt-oldbuild')
    expect(await old.match('index.html')).toBeTruthy()
  })

  it('a chunk answered by a redirect to a login page fails the install too', async () => {
    // An auth proxy in front answers every request with its login page — 200, and `cache.add`
    // would have stored that HTML under the main bundle's URL.
    await loadSW()
    const old = await previousBuild()
    fetchImpl = async (u) =>
      String(u as string) === 'index.html'
        ? { ok: true, status: 200, redirected: false, text: async () => shellHtml }
        : { ok: true, status: 200, redirected: true, text: async () => '<html>sign in</html>' }

    await expect(fire('install')).rejects.toThrow(/index-new\.js.*redirected/)
    expect(skipWaiting).toBe(0)
    expect((await workerCaches.open(CACHE)).keys()).toEqual([])

    await fire('activate')
    expect(await workerCaches.keys()).toContain('opengym-rt-oldbuild')
    expect(await old.match('index.html')).toBeTruthy()
  })

  it('an icon that will not cache is not worth failing an install over', async () => {
    await loadSW()
    await previousBuild()
    const withIcon =
      '<html><head><script src="./assets/index-new.js"></script>' +
      '<link rel="stylesheet" href="./assets/index-new.css"><link rel="icon" href="./icon-512.png"></head></html>'
    fetchImpl = async (u) =>
      String(u as string) === 'index.html'
        ? { ok: true, status: 200, redirected: false, text: async () => withIcon }
        : String(u as string).endsWith('.png')
          ? { ok: false, status: 404 }
          : { ok: true, status: 200, clone: () => ({}) }

    await fire('install')
    expect(skipWaiting).toBe(1)
    await fire('activate')

    expect(await workerCaches.keys()).toEqual([CACHE])
    const c = await workerCaches.open(CACHE)
    expect(c.keys()).toEqual(expect.arrayContaining(['./assets/index-new.js', './assets/index-new.css', 'index.html']))
  })

  it('an install that got the shell takes over and drops the previous build', async () => {
    await loadSW()
    await previousBuild()
    fetchImpl = async (u) =>
      String(u as string) === 'index.html'
        ? { ok: true, status: 200, redirected: false, text: async () => shellHtml }
        : { ok: true, status: 200, clone: () => ({}) }

    await fire('install')
    expect(skipWaiting).toBe(1)
    await fire('activate')

    expect(await workerCaches.keys()).toEqual([CACHE])
    expect((await workerCaches.open(CACHE)).keys()).toContain('index.html')
  })
})

// The push service rotates a subscription (expiry, a key change) and the worker re-registers it,
// usually with no page open. It sent no device id, so the server's row lost it and the rest-timer
// alert for that account went to every device until a page next booted. The page leaves the id
// in a cache the worker can read (lib/push.js shareDeviceId).
describe("sw.js re-registers a rotated push subscription with the page's device id", () => {
  const rotated = {
    endpoint: 'https://push.example/e2',
    options: { applicationServerKey: new Uint8Array([1, 2, 3]).buffer },
    toJSON: () => ({ endpoint: 'https://push.example/e2', keys: { p256dh: 'p2', auth: 'a2' } }),
  }
  const rotate = async () => {
    const sent: [string, unknown][] = []
    fetchImpl = async (url, init) => {
      sent.push([String(url as string), JSON.parse(String(requiredTestValue(init).body))])
      return { ok: true, status: 200 }
    }
    await fire('pushsubscriptionchange', {
      oldSubscription: { endpoint: 'https://push.example/e1', options: rotated.options },
      newSubscription: rotated,
    })
    return sent
  }
  // The same cache name and key on both sides, read out of the two files, so the page and the
  // worker cannot drift apart without this failing.
  const constant = (src: string, name: string) => src.match(new RegExp('const ' + name + " = '([^']+)'"))?.[1]
  const pageSrc = readFileSync(new URL('./push.ts', import.meta.url), 'utf8')
  const swSrc = readFileSync(new URL('../sw.ts', import.meta.url), 'utf8')
  const DEVICE_CACHE = requiredTestValue(constant(pageSrc, 'DEVICE_CACHE'))
  const DEVICE_URL = requiredTestValue(constant(pageSrc, 'DEVICE_URL'))

  it('the page and the worker look in the same place', () => {
    expect(DEVICE_CACHE).toBeTruthy()
    expect(DEVICE_URL).toBeTruthy()
    expect(constant(swSrc, 'DEVICE_CACHE')).toBe(DEVICE_CACHE)
    expect(constant(swSrc, 'DEVICE_URL')).toBe(DEVICE_URL)
  })

  it('sends the device id the page left', async () => {
    await loadSW()
    await (await workerCaches.open(DEVICE_CACHE)).put(DEVICE_URL, new Response('dev1234abcd'))
    expect(await rotate()).toEqual([
      [
        'api/push/subscribe',
        {
          subscription: { endpoint: 'https://push.example/e2', keys: { p256dh: 'p2', auth: 'a2' } },
          deviceId: 'dev1234abcd',
        },
      ],
    ])
  })

  it('with nothing left there, sends the subscription alone, as before', async () => {
    await loadSW()
    const sent = await rotate()
    expect(sent).toHaveLength(1)
    expect(sent[0][1]).toEqual({
      subscription: { endpoint: 'https://push.example/e2', keys: { p256dh: 'p2', auth: 'a2' } },
    })
  })

  it("a new build's activate sweeps the old build's cache and keeps the device id", async () => {
    await loadSW()
    await previousBuild()
    await (await workerCaches.open(DEVICE_CACHE)).put(DEVICE_URL, new Response('dev1234abcd'))
    fetchImpl = async (u) =>
      String(u as string) === 'index.html'
        ? { ok: true, status: 200, redirected: false, text: async () => shellHtml }
        : { ok: true, status: 200, clone: () => ({}) }
    await fire('install')
    await fire('activate')
    expect(
      (await workerCaches.keys()).sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)),
    ).toEqual([CACHE, DEVICE_CACHE].sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)))
    const kept = requiredTestValue(await (await workerCaches.open(DEVICE_CACHE)).match(DEVICE_URL))
    if (!kept.text) throw new Error('The cached device id must be a text response')
    expect(await kept.text()).toBe('dev1234abcd')
  })
})
