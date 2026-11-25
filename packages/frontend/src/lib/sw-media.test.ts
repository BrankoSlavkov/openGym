import { requiredTestValue } from '../test-required.ts'
// @vitest-environment node

/* Exercise media offline (#281). The worker keeps img/ and gif/ in a cache of its own that an
 * update does not sweep, adopts what an older build had cached, never keeps a login page or a
 * refusal under an image's URL, and stays under its size cap by dropping the least recently
 * used first. src/sw.ts is evaluated as-is against a small worker environment whose caches
 * keep entries in write order, the way the Cache API does. */
import { compileWorker, workerSource } from '../../scripts/compile-worker.ts'
import { describe, expect, it } from 'vite-plus/test'
import { MEDIA_CACHE } from './media-prefetch.ts'

const SW = await compileWorker()
const BUILD = 'opengym-rt-__BUILD__'
const MEDIA = 'opengym-media-v1'
const ORIGIN = 'https://gym.test'
type RequestKey = string | { url: string; headers?: Headers }
interface WorkerEventFixture {
  request?: { url: string; method: string; mode: string; headers: Headers }
  respondWith?: (response: Response | Promise<Response>) => void
  waitUntil: (work: Promise<unknown>) => void
}
const keyOf = (r: RequestKey) => (typeof r === 'string' ? new URL(r, ORIGIN + '/').href : r.url)

class OrderedCache {
  m: Map<string, Response>
  constructor() {
    this.m = new Map()
  }
  async put(req: RequestKey, res: Response) {
    const k = keyOf(req)
    this.m.delete(k)
    this.m.set(k, res)
  } // a write moves to the end
  async match(req: RequestKey) {
    const r = this.m.get(keyOf(req))
    return r ? r.clone() : undefined
  }
  async keys() {
    return [...this.m.keys()].map((url) => ({ url }))
  }
  async delete(req: RequestKey) {
    return this.m.delete(keyOf(req))
  }
  urls() {
    return [...this.m.keys()]
  }
}
// `all` carries the caches over from an earlier worker: the browser stops an idle worker and
// starts a fresh one, and the caches are what survives.
function worker(all: Map<string, OrderedCache> = new Map()) {
  const handlers = new Map<string, (event: WorkerEventFixture) => void>()
  const caches = {
    open: async (n: string) => {
      if (!all.has(n)) all.set(n, new OrderedCache())
      return requiredTestValue(all.get(n))
    },
    keys: async () => [...all.keys()],
    delete: async (n: string) => all.delete(n),
    match: async (req: RequestKey) => {
      for (const c of all.values()) {
        const hit = await c.match(req)
        if (hit) return hit
      }
      return undefined
    },
  }
  const net: { up: boolean; answer: ((url: string) => Response | Promise<Response>) | null } = { up: true, answer: null }
  const env = { net, fetched: [] as string[], ranges: [] as string[], all, caches }
  const fetch = async (req: RequestKey) => {
    const url = keyOf(req)
    env.fetched.push(url)
    env.ranges.push(typeof req === 'string' ? '' : req.headers?.get('range') || '')
    if (!env.net.up) throw new TypeError('Failed to fetch')
    if (env.net.answer) return env.net.answer(url)
    return new Response('GIF89a' + url, {
      status: 200,
      headers: { 'content-type': 'image/gif', 'content-length': String(40 * 1024 * 1024) },
    })
  }
  const self = {
    addEventListener: (t: string, f: (event: WorkerEventFixture) => void) => {
      handlers.set(t, f)
    },
    skipWaiting: () => {},
    clients: { claim: async () => {} },
    registration: {},
  }
  // oxlint-disable-next-line typescript/no-implied-eval -- The fixture executes the compiled browser script in an isolated test environment.
  new Function('self', 'caches', 'fetch', 'location', SW)(self, caches, fetch, new URL(ORIGIN + '/sw.js'))
  const get = async (path: string, headers?: HeadersInit) => {
    const pending: Promise<unknown>[] = []
    const responded: { value: Response | Promise<Response> | null } = { value: null }
    const e = {
      request: { url: ORIGIN + path, method: 'GET', mode: 'no-cors', headers: new Headers(headers || {}) },
      respondWith: (p: Response | Promise<Response>) => {
        responded.value = p
      },
      waitUntil: (p: Promise<unknown>) => {
        pending.push(p)
      },
    }
    requiredTestValue(handlers.get('fetch'))(e)
    const res = requiredTestValue(responded.value)
    await Promise.all(pending)
    // A write-back may have been queued after the answer was handed over.
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r, 0))
      await Promise.all(pending)
    }
    return res
  }
  const activate = async () => {
    let done: Promise<unknown> | undefined
    requiredTestValue(handlers.get('activate'))({
      waitUntil: (p: Promise<unknown>) => {
        done = p
      },
    })
    await Promise.resolve(done)
  }
  const media = () => all.get(MEDIA)
  return { ...env, get, activate, media }
}

describe('sw.js exercise media', () => {
  it('is kept in a cache of its own and answers offline from it', async () => {
    const w = worker()
    const res = await w.get('/gif/0001.gif')
    expect(res.status).toBe(200)
    expect(requiredTestValue(w.media()).urls()).toEqual([ORIGIN + '/gif/0001.gif'])
    expect(w.all.get(BUILD)?.urls() || []).toEqual([])

    w.net.up = false
    const again = await w.get('/gif/0001.gif')
    expect(await again.text()).toBe('GIF89a' + ORIGIN + '/gif/0001.gif')
  })

  it('survives an update: activate sweeps old builds, never the media, and adopts what an old build had cached', async () => {
    const w = worker()
    await w.get('/img/0002.jpg')
    const old = await w.caches.open('opengym-rt-oldbuild')
    await old.put(ORIGIN + '/gif/0003.gif', new Response('old gif', { headers: { 'content-type': 'image/gif' } }))
    await old.put(ORIGIN + '/assets/index-old.js', new Response('old code'))
    const shell = await w.caches.open(BUILD)
    await shell.put('index.html', new Response('<html></html>'))

    await w.activate()
    expect(await w.caches.keys()).toEqual(expect.arrayContaining([BUILD, MEDIA]))
    expect(await w.caches.keys()).not.toContain('opengym-rt-oldbuild')
    expect(requiredTestValue(w.media()).urls()).toEqual([ORIGIN + '/img/0002.jpg', ORIGIN + '/gif/0003.gif'])

    w.net.up = false
    expect(await (await w.get('/gif/0003.gif')).text()).toBe('old gif')
  })

  it("does not adopt a login page an older build had cached under an image's URL", async () => {
    const w = worker()
    const old = await w.caches.open('opengym-rt-oldbuild')
    // v1.3.8 kept any ok answer, so a proxy's sign-in page could sit under a gif's URL. This
    // small cache's clone() drops a `redirected` flag, so the page's own type is what is
    // checked here.
    await old.put(
      ORIGIN + '/gif/0004.gif',
      new Response('<html>sign in</html>', { headers: { 'content-type': 'text/html' } }),
    )
    await old.put(
      ORIGIN + '/gif/0005.gif',
      new Response('<html>sign in</html>', { headers: { 'content-type': 'Text/HTML; charset=utf-8' } }),
    )
    await old.put(ORIGIN + '/gif/0006.gif', new Response('real gif', { headers: { 'content-type': 'image/gif' } }))
    const shell = await w.caches.open(BUILD)
    await shell.put('index.html', new Response('<html></html>'))

    await w.activate()
    expect(requiredTestValue(w.media()).urls()).toEqual([ORIGIN + '/gif/0006.gif'])
    // With the old build gone, the next view with a network fetches the real animation.
    await w.get('/gif/0005.gif')
    expect(w.fetched).toEqual([ORIGIN + '/gif/0005.gif'])
    expect(await (await w.caches.open(MEDIA)).match(ORIGIN + '/gif/0005.gif')).toBeTruthy()
  })

  it('an activate with no media anywhere creates no media cache', async () => {
    const w = worker()
    const shell = await w.caches.open(BUILD)
    await shell.put('index.html', new Response('<html></html>'))
    await w.activate()
    expect(await w.caches.keys()).toEqual([BUILD])
  })

  it("keeps no login page, redirect or refusal under an image's URL", async () => {
    const w = worker()
    w.net.answer = (url: string) =>
      url.endsWith('a.gif')
        ? Object.defineProperty(
            new Response('<html>sign in</html>', { headers: { 'content-type': 'text/html' } }),
            'redirected',
            { value: true },
          )
        : url.endsWith('b.gif')
          ? new Response('<html>sign in</html>', { headers: { 'content-type': 'text/html; charset=utf-8' } })
          : new Response('no', { status: 401 })
    await w.get('/gif/a.gif')
    await w.get('/gif/b.gif')
    await w.get('/gif/c.gif')
    expect(requiredTestValue(w.media()).urls()).toEqual([])
  })

  it('stays under its cap, dropping the least recently used first', async () => {
    const first = worker()
    // 40 MB each by Content-Length: the cap (150 MB) holds three of them.
    for (const n of [1, 2, 3]) await first.get(`/gif/${n}.gif`)
    // A later worker that shows the oldest again moves it to the back of the line, once.
    const w = worker(first.all)
    await w.get('/gif/1.gif')
    await w.get('/gif/1.gif')
    expect(
      requiredTestValue(w
        .media())
        .urls()
        .map((u) => u.slice(-5)),
    ).toEqual(['2.gif', '3.gif', '1.gif'])
    expect(w.fetched).toEqual([]) // both from the cache
    // Trimming runs every twentieth new entry this worker writes; small ones fill the gap.
    w.net.answer = (url: string|string[]) =>
      new Response('x', {
        headers: {
          'content-type': 'image/jpeg',
          'content-length': url.includes('/img/') ? '1024' : String(40 * 1024 * 1024),
        },
      })
    await w.get('/gif/4.gif')
    for (let i = 0; i < 19; i++) await w.get(`/img/${i}.jpg`)
    const left = requiredTestValue(w
      .media())
      .urls()
      .map((u: string|string[]) => u.slice(u.lastIndexOf('/') + 1))
    expect(left).not.toContain('2.gif')
    expect(left).toEqual(expect.arrayContaining(['3.gif', '1.gif', '4.gif', '0.jpg', '18.jpg']))
    expect(left).toHaveLength(22)
  })

  describe('a video clip, asked for in ranges', () => {
    const CLIP = '0123456789abcdefghij' // 20 bytes
    const clip = () =>
      new Response(CLIP, { status: 200, headers: { 'content-type': 'video/mp4', 'content-length': '20' } })

    it('a miss fetches the whole file without the Range, keeps it, and answers with the 206 asked for', async () => {
      const w = worker()
      w.net.answer = clip
      const res = await w.get('/exercise-media/clip/0001.mp4', { range: 'bytes=0-' })
      expect(w.ranges).toEqual([''])
      expect(res.status).toBe(206)
      expect(res.headers.get('content-range')).toBe('bytes 0-19/20')
      expect(res.headers.get('content-type')).toBe('video/mp4')
      expect(await res.text()).toBe(CLIP)
      expect(requiredTestValue(w.media()).urls()).toEqual([ORIGIN + '/exercise-media/clip/0001.mp4'])
      const kept = await requiredTestValue(w.media()).match(ORIGIN + '/exercise-media/clip/0001.mp4')
      expect(requiredTestValue(kept).status).toBe(200)
    })

    it('a hit answers each range with a 206 cut from the cached file, offline too', async () => {
      const w = worker()
      w.net.answer = clip
      await w.get('/exercise-media/clip/0002.mp4')
      w.net.up = false
      const part = await w.get('/exercise-media/clip/0002.mp4', { range: 'bytes=2-5' })
      expect(part.status).toBe(206)
      expect(part.headers.get('content-range')).toBe('bytes 2-5/20')
      expect(part.headers.get('content-length')).toBe('4')
      expect(await part.text()).toBe('2345')
      const tail = await w.get('/exercise-media/clip/0002.mp4', { range: 'bytes=-3' })
      expect(tail.headers.get('content-range')).toBe('bytes 17-19/20')
      expect(await tail.text()).toBe('hij')
      const past = await w.get('/exercise-media/clip/0002.mp4', { range: 'bytes=10-99' })
      expect(past.headers.get('content-range')).toBe('bytes 10-19/20')
      const beyond = await w.get('/exercise-media/clip/0002.mp4', { range: 'bytes=40-' })
      expect(beyond.status).toBe(416)
      expect(beyond.headers.get('content-range')).toBe('bytes */20')
      // without a Range, still the whole file as before
      const whole = await w.get('/exercise-media/clip/0002.mp4')
      expect(whole.status).toBe(200)
      expect(await whole.text()).toBe(CLIP)
    })

    it('a refusal or a partial answer from the network is passed on and not kept', async () => {
      const w = worker()
      w.net.answer = () => new Response('no', { status: 401 })
      expect((await w.get('/exercise-media/clip/0003.mp4', { range: 'bytes=0-' })).status).toBe(401)
      w.net.answer = () =>
        new Response('01', { status: 206, headers: { 'content-type': 'video/mp4', 'content-range': 'bytes 0-1/20' } })
      expect((await w.get('/exercise-media/clip/0003.mp4', { range: 'bytes=0-' })).status).toBe(206)
      expect(requiredTestValue(w.media()).urls()).toEqual([])
    })
  })

  it('names the same cache as the page-side prefetch', () => {
    expect(workerSource()).toContain(`const MEDIA = '${MEDIA_CACHE}'`)
    expect(MEDIA_CACHE).toBe(MEDIA)
  })
})
