// Publish complete, immutable generations through one atomically replaced symlink.
// Old generations stay available to processes that already resolved their imports, for a day after
// they stop being current: each publication marks the one it replaces and removes the older ones (the
// concurrency test alone leaves three per run).
import { spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

const frontend = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(frontend, 'src')
const spec = join(frontend, '../api/openapi.json')
const output = join(source, 'generated')
const clients = ['api.ts', 'fetch.ts']

function hasClients(dir: string) {
  return clients.every((client) => existsSync(join(dir, client)))
}

function inputs() {
  const document = readFileSync(spec)
  const fingerprint = createHash('sha256')
    .update(document)
    .update(readFileSync(join(frontend, 'orval.config.ts')))
    .update(readFileSync(join(frontend, '../../bun.lock')))
    .digest('hex')
  return { document, fingerprint }
}

const KEEP_MS = 24 * 60 * 60 * 1000

/** Removes generations in `dir` older than a day, never the one `generated` points at. */
export function pruneGenerations(dir = source, now = Date.now()) {
  try {
    const current = readlinkSync(join(dir, 'generated'))
    for (const name of readdirSync(dir)) {
      // mkdtemp's names only: not the links being published, nor a legacy folder.
      if (!/^\.generated-[A-Za-z0-9]{6}$/.test(name) || name === current) continue
      const full = join(dir, name)
      const stat = lstatSync(full)
      if (stat.isDirectory() && now - stat.mtimeMs > KEEP_MS) rmSync(full, { recursive: true, force: true })
    }
  } catch {
    /* Tidying up never fails a publication (another generator may be pruning too). */
  }
}

export function generateApiClient() {
  const { document, fingerprint } = inputs()
  const staging = mkdtempSync(join(source, '.generated-'))
  const link = join(source, '.generated-link-' + randomUUID())
  let published = false
  let legacy: string | undefined
  try {
    const snapshot = join(staging, 'openapi.json')
    writeFileSync(snapshot, document)
    const run = spawnSync('bun', ['x', 'orval', '--config', 'orval.config.ts'], {
      cwd: frontend,
      stdio: 'inherit',
      env: { ...process.env, OPENGYM_GENERATED_DIR: staging, OPENGYM_OPENAPI_SPEC: snapshot },
    })
    if (run.status !== 0 || !hasClients(staging)) {
      throw new Error('Orval could not generate both API clients')
    }
    writeFileSync(join(staging, '.fingerprint'), fingerprint)
    symlinkSync(staging.slice(source.length + 1), link, 'dir')
    // Convert output from older checkouts once. Subsequent publications are atomic.
    if (existsSync(output) && !lstatSync(output).isSymbolicLink()) {
      legacy = join(source, '.generated-legacy-' + randomUUID())
      try {
        renameSync(output, legacy)
      } catch (error) {
        if (existsSync(output) && !lstatSync(output).isSymbolicLink()) throw error
      }
    }
    let replaced: string | undefined
    try {
      replaced = readlinkSync(output)
    } catch {
      /* the first publication, or a legacy folder */
    }
    renameSync(link, output)
    published = true
    // Its day starts now, when it stops being current, not when it was made.
    if (replaced && /^\.generated-[A-Za-z0-9]{6}$/.test(replaced)) {
      try {
        const now = new Date()
        utimesSync(join(source, replaced), now, now)
      } catch {
        /* another generator removed it already */
      }
    }
  } finally {
    rmSync(link, { force: true })
    if (!published) {
      if (legacy && existsSync(legacy) && !existsSync(output)) renameSync(legacy, output)
      rmSync(staging, { recursive: true, force: true })
    }
  }
  pruneGenerations()
}

export function ensureApiClient() {
  let current: string | undefined
  try {
    current = readFileSync(join(output, '.fingerprint'), 'utf8')
  } catch {
    /* A legacy or missing generation needs publishing. */
  }
  if (!hasClients(output) || current !== inputs().fingerprint) generateApiClient()
}

export function apiClient(): Plugin {
  return {
    name: 'opengym-api-client',
    config() {
      ensureApiClient()
    },
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--force')) generateApiClient()
  else ensureApiClient()
}
