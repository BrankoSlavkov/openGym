// oxlint-disable-next-line typescript/triple-slash-reference -- Inferred test projects need the virtual CSS module declaration.
/// <reference path="./env.d.ts" />
// Vitest setup, run before every test file (vite.config.ts test.setupFiles).
//
// Node 24 and later ship a Web Storage of their own: `localStorage` sits on the global and is
// unusable unless node was started with --localstorage-file (undefined, or a getter that throws).
// Vitest's happy-dom environment does not overwrite a global that already exists, so a happy-dom
// test got Node's instead of happy-dom's and the first getItem threw: 565 failures on Node 26
// (#733). Node 22, which CI uses, has none, and nothing here changes anything there.
//
// The stand-in is happy-dom's own Storage, and the `Storage` global goes with it: the multi-tab
// and quota tests patch Storage.prototype.setItem, and Node's Storage class would leave that
// patch on a prototype nobody uses.
import { Storage } from 'happy-dom'

// `in`, not reading s.getItem: happy-dom binds a method onto the instance the first time it is
// read, and then a test that patches Storage.prototype.setItem (the multi-tab and quota tests)
// never sees the calls.
const usable = (s: unknown) => s != null && typeof s === 'object' && 'getItem' in s && 'setItem' in s

type StorageEnvironment = { document?: unknown; localStorage?: unknown; sessionStorage?: unknown; Storage?: unknown }

export function ensureWebStorage(g: StorageEnvironment = globalThis) {
  // Only a DOM environment; a node-environment test that wants storage brings its own stub.
  if (typeof g.document === 'undefined') return
  for (const key of ['localStorage', 'sessionStorage'] as const) {
    let current
    try {
      current = g[key]
    } catch {
      current = null
    }
    if (usable(current)) continue
    Object.defineProperty(g, key, { value: new Storage(), configurable: true, writable: true })
    if (g.Storage !== Storage)
      Object.defineProperty(g, 'Storage', { value: Storage, configurable: true, writable: true })
  }
}

ensureWebStorage()

// The shell starts loading its Home and Plan screens as soon as it is imported (shell/solid-views.ts).
// A test file that ends first used to tear its environment down under those imports, an "Unhandled
// Rejection: Cannot load ... after the environment was torn down" that fails the run although every
// test passed. Each file now waits for the imports it started before it is torn down.
import { afterAll, vi } from 'vite-plus/test'
afterAll(() => vi.dynamicImportSettled())
