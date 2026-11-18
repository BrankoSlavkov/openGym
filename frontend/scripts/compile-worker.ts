import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { transformWithOxc } from 'vite'

const workerPath = fileURLToPath(new URL('../src/sw.ts', import.meta.url))

export const workerSource = () => readFileSync(workerPath, 'utf8')

/** Used by the dev server, production build and worker tests. The URL remains sw.js. */
export async function compileWorker(source = workerSource()) {
  return (await transformWithOxc(source, workerPath, { sourceType: 'script' })).code
}
