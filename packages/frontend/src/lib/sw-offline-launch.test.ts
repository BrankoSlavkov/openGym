import { requiredTestValue } from '../test-required.ts'
// Regression test for issue #274: on iOS, a cold-launch of the installed PWA with no network
// left the app on a black/white screen forever. The reporter traced it to the service worker's
// network-first fetch handler — a dead radio does not reject fetch() quickly, it just never
// settles, so the .catch() that falls back to the cached shell never runs.
//
// The first fix aborted every request after 3 s. An abort that fires once the headers are in
// errors the body the page is still reading, so on a slow connection a locale pack or a chunk
// that was on its way failed outright; and AbortSignal.timeout does not exist before iOS 16,
// where the handler threw before it answered at all. The worker now answers from the cache once
// the network has kept a request waiting 3 s, and aborts nothing.
//
// This loads the real production file (src/sw.ts) into a sandboxed context and drives its
// actual 'fetch' listener, rather than re-implementing the logic here — the thing under test is
// the shipped worker, not a description of it. Time is a clock the test moves by hand; the
// sandbox's AbortSignal.timeout runs on it too, and the network stub errors a body it is still
// sending when its request is aborted, the way fetch does.
import { compileWorker } from '../../scripts/compile-worker.ts'
import { describe, it, expect } from 'vite-plus/test'
import vm from 'node:vm'

const swSource = await compileWorker()

const settle = () => new Promise((r) => setImmediate(r))

interface RequestFixture { url: string; method?: string; mode?: string }
type FetchFixture = (request: RequestFixture | string, options?: RequestInit) => Promise<Response>
interface FetchEventFixture {
  request: RequestFixture
  respondWith: (response: Response | Promise<Response>) => void
  readonly response: Promise<Response>
}
function manualClock() {
  let now = 0
  let id = 0
  const timers = new Map<number, { at: number; fn: () => void }>()
  return {
    setTimeout: (fn: () => void, ms = 0) => {
      timers.set(++id, { at: now + (ms || 0), fn })
      return id
    },
    clearTimeout: (t: number) => {
      timers.delete(t)
    },
    async advance(this: void, ms: number) {
      now += requiredTestValue(ms)
      for (const [k, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) {
        if (t.at <= now && timers.has(k)) {
          timers.delete(k)
          t.fn()
        }
      }
      await settle()
    },
  }
}

/** Run the real sw.js source in a sandbox and hand back what it registered. */
function loadServiceWorker({ fetchImpl, abortSignal = true }: { fetchImpl: FetchFixture; abortSignal?: boolean }) {
  const listeners: Record<string, (event: FetchEventFixture) => void> = {}
  const cacheStore = new Map<string, Response>()
  const cache = {
    match: (req: RequestFixture | string) => Promise.resolve(cacheStore.get(typeof req === 'string' ? req : req.url)),
    put: (req: RequestFixture | string, res: Response) => {
      cacheStore.set(typeof req === 'string' ? req : req.url, res)
      return Promise.resolve()
    },
    add: () => Promise.resolve(),
  }
  const self = {
    addEventListener: (type: string, cb: (event: FetchEventFixture) => void) => {
      listeners[type] = cb
    },
    skipWaiting: () => {},
    clients: { claim: () => Promise.resolve() },
    registration: {},
  }
  const clock = manualClock()
  const context = {
    self,
    caches: {
      open: () => Promise.resolve(cache),
      keys: () => Promise.resolve([]),
      delete: () => Promise.resolve(true),
      match: cache.match,
    },
    fetch: fetchImpl,
    location: { origin: 'https://gym.example' },
    URL,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    console,
    AbortSignal: {} as { timeout?: (milliseconds: number) => AbortSignal },
  }
  // iOS before 16 has AbortSignal but not AbortSignal.timeout.
  context.AbortSignal = !abortSignal
    ? {}
    : {
        timeout: (ms: number) => {
          const c = new AbortController()
          clock.setTimeout(
            () => c.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError')),
            ms,
          )
          return c.signal
        },
      }
  vm.createContext(context)
  vm.runInContext(swSource, context)
  return { listeners, cache, clock }
}

function makeFetchEvent(url: string, mode = 'navigate'): FetchEventFixture {
  const response: { value: Promise<Response> | null } = { value: null }
  return {
    request: { url, method: 'GET', mode },
    respondWith: (answer) => { response.value = Promise.resolve(answer) },
    get response() { return requiredTestValue(response.value) },
  }
}

// A dead radio: the request never resolves or rejects on its own — only an abort ends it.
const deadRadio: FetchFixture = (req, opts) =>
  new Promise<Response>((resolve, reject) => {
    opts?.signal?.addEventListener('abort', () => reject(opts.signal?.reason))
  })

// Headers at once, the body in two parts: the second when the test calls `finish()`. An abort
// before then errors the body, as fetch does.
function slowBody(first: string, rest: string) {
  const enc = new TextEncoder()
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined
  const fetch: FetchFixture = (req, opts) => {
    const body = new ReadableStream<Uint8Array>({
      start(c) { controller = c; c.enqueue(enc.encode(first)) },
    })
    opts?.signal?.addEventListener('abort', () => requiredTestValue(controller).error(opts.signal?.reason))
    return Promise.resolve(new Response(body, { status: 200, headers: { 'content-type': 'text/javascript' } }))
  }
  const finish = () => {
    requiredTestValue(controller).enqueue(enc.encode(rest))
    requiredTestValue(controller).close()
  }
  return { fetch, finish }
}

// A server that takes its time before it answers at all: the test hands the answer over.
function lateAnswer() {
  let answer: (body?: BodyInit | null) => void = () => { throw new Error('The request has not started') }
  const fetch: FetchFixture = (req, opts) => new Promise<Response>((resolve, reject) => {
    answer = (body) => resolve(new Response(body, { status: 200 }))
    opts?.signal?.addEventListener('abort', () => reject(opts.signal?.reason))
  })
  return { fetch, get answer() { return answer } }
}

describe('service worker offline cold-launch (issue #274)', () => {
  it('a navigation the network never answers is answered from the cached shell after 3 s, not before', async () => {
    const { listeners, cache, clock } = loadServiceWorker({ fetchImpl: deadRadio })
    await cache.put('index.html', new Response('cached-shell'))

    const e = makeFetchEvent('https://gym.example/')
    listeners.fetch(e)
    await clock.advance(2999)
    const early = await Promise.race([e.response.then(() => 'settled'), settle().then(() => 'still-pending')])
    expect(early).toBe('still-pending')

    await clock.advance(1)
    const res = await e.response
    expect(await res.text()).toBe('cached-shell')
  })

  it('a script whose body is still arriving after 3 s reaches the page whole, and is cached', async () => {
    const net = slowBody('export const pack = {', ' hello: "Hallo" }')
    const { listeners, cache, clock } = loadServiceWorker({ fetchImpl: net.fetch })
    // Not a hashed build chunk (those are served from the cache once they are in it, below).
    await cache.put('https://gym.example/locale/de.js', new Response('the copy from the last build'))

    const e = makeFetchEvent('https://gym.example/locale/de.js', 'cors')
    listeners.fetch(e)
    const res = await e.response
    await clock.advance(3000)
    net.finish()

    expect(await res.text()).toBe('export const pack = { hello: "Hallo" }')
    await settle()
    expect(await (requiredTestValue(await cache.match('https://gym.example/locale/de.js'))).text()).toBe(
      'export const pack = { hello: "Hallo" }',
    )
  })

  it('a request the cache cannot answer waits for a slow network past 3 s instead of failing', async () => {
    const net = lateAnswer()
    const { listeners, clock } = loadServiceWorker({ fetchImpl: net.fetch })

    const e = makeFetchEvent('https://gym.example/assets/hi-new.js', 'cors')
    listeners.fetch(e)
    await clock.advance(10000)
    net.answer('export default {}')

    const res = await e.response
    expect(res).toBeTruthy()
    expect(await res.text()).toBe('export default {}')
  })

  it('a network that fails outright falls back to the cache at once', async () => {
    const { listeners, cache } = loadServiceWorker({
      fetchImpl: () => Promise.reject(new TypeError('Failed to fetch')),
    })
    await cache.put('index.html', new Response('cached-shell'))

    const e = makeFetchEvent('https://gym.example/')
    listeners.fetch(e)
    expect(await (await e.response).text()).toBe('cached-shell')
  })

  it('works where AbortSignal.timeout does not exist (iOS before 16)', async () => {
    const { listeners, cache, clock } = loadServiceWorker({ fetchImpl: deadRadio, abortSignal: false })
    await cache.put('index.html', new Response('cached-shell'))

    const e = makeFetchEvent('https://gym.example/')
    expect(() => listeners.fetch(e)).not.toThrow()
    expect(e.response).toBeTruthy()
    await clock.advance(3000)
    expect(await (await e.response).text()).toBe('cached-shell')
  })

  // A hashed chunk never changes under its name, so a start does not ask the network about it.
  it('a hashed build chunk in the cache is answered from it without the network', async () => {
    let asked = 0
    const { listeners, cache } = loadServiceWorker({
      fetchImpl: () => {
        asked++
        return Promise.resolve(new Response('net'))
      },
    })
    await cache.put('https://gym.example/assets/Stats-Be9GntYl.js', new Response('cached chunk'))
    const e = makeFetchEvent('https://gym.example/assets/Stats-Be9GntYl.js', 'cors')
    listeners.fetch(e)
    expect(await (await e.response).text()).toBe('cached chunk')
    expect(asked).toBe(0)
  })

  it('a hashed chunk not cached yet comes from the network and is kept, a redirected answer is not', async () => {
    const answers = [new Response('export default 1'), Object.assign(new Response('<html>login</html>'), {})]
    Object.defineProperty(answers[1], 'redirected', { value: true })
    const { listeners, cache } = loadServiceWorker({ fetchImpl: () => Promise.resolve(requiredTestValue(answers.shift())) })
    const e = makeFetchEvent('https://gym.example/gym/assets/index-DdAX9ec6.js', 'cors')
    listeners.fetch(e)
    expect(await (await e.response).text()).toBe('export default 1')
    await settle()
    expect(await (requiredTestValue(await cache.match('https://gym.example/gym/assets/index-DdAX9ec6.js'))).text()).toBe(
      'export default 1',
    )
    const e2 = makeFetchEvent('https://gym.example/assets/sheets-ficOiT8i.js', 'cors')
    listeners.fetch(e2)
    await e2.response
    await settle()
    expect(await cache.match('https://gym.example/assets/sheets-ficOiT8i.js')).toBeUndefined()
  })
})
