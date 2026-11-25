import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vite-plus/test'
import { ensureApiClient, generateApiClient } from './api-client.ts'

const frontend = new URL('..', import.meta.url).pathname
const generated = join(frontend, 'src/generated')

function generate() {
  return new Promise<void>((resolve, reject) => {
    const child = spawn('bun', ['scripts/api-client.ts', '--force'], { cwd: frontend, stdio: 'pipe' })
    let log = ''
    child.stdout.on('data', chunk => { log += chunk })
    child.stderr.on('data', chunk => { log += chunk })
    child.on('error', reject)
    child.on('exit', code => code === 0 ? resolve() : reject(new Error(log)))
  })
}

describe('API client publication', () => {
  it('keeps the previous generation readable while concurrent generators publish complete clients', async () => {
    ensureApiClient()
    const previous = readlinkSync(generated)
    const original = readFileSync(join(generated, 'api.ts'), 'utf8')
    const failures: unknown[] = []
    const reader = setInterval(() => {
      try {
        const target = readlinkSync(generated)
        expect(readFileSync(join(frontend, 'src', target, 'api.ts'), 'utf8')).toBe(original)
        expect(readFileSync(join(frontend, 'src', target, '.fingerprint'), 'utf8')).toHaveLength(64)
      } catch (error) { failures.push(error) }
    }, 10)
    try { await Promise.all([generate(), generate(), generate()]) }
    finally { clearInterval(reader) }
    expect(failures).toEqual([])
    expect(readFileSync(join(frontend, 'src', previous, 'api.ts'), 'utf8')).toBe(original)
  }, 120_000)

  it('preserves the published client when Orval fails', () => {
    const previous = readlinkSync(generated)
    const dir = mkdtempSync(join(tmpdir(), 'opengym-orval-failure-'))
    const originalPath = process.env.PATH
    writeFileSync(join(dir, 'bun'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
    process.env.PATH = dir + ':' + originalPath
    try {
      expect(() => generateApiClient()).toThrow('Orval could not generate')
      expect(readlinkSync(generated)).toBe(previous)
      expect(readFileSync(join(generated, 'api.ts'), 'utf8').length).toBeGreaterThan(0)
    } finally {
      process.env.PATH = originalPath
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
