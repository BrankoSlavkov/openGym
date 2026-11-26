// Publish complete, immutable generations through one atomically replaced symlink.
// Old generations stay available to processes that already resolved their imports.
import { spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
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
    renameSync(link, output)
    published = true
  } finally {
    rmSync(link, { force: true })
    if (!published) {
      if (legacy && existsSync(legacy) && !existsSync(output)) renameSync(legacy, output)
      rmSync(staging, { recursive: true, force: true })
    }
  }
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
