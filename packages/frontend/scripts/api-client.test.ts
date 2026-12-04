import { spawn } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vite-plus/test'
import { ensureApiClient, generateApiClient, pruneGenerations } from './api-client.ts'

const frontend = new URL('..', import.meta.url).pathname
const generated = join(frontend, 'src/generated')

function generate() {
  return new Promise<void>((resolve, reject) => {
    const child = spawn('bun', ['scripts/api-client.ts', '--force'], { cwd: frontend, stdio: 'pipe' })
    let log = ''
    child.stdout.on('data', (chunk) => {
      log += chunk
    })
    child.stderr.on('data', (chunk) => {
      log += chunk
    })
    child.on('error', reject)
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(log))))
  })
}

describe('API client publication', () => {
  it('keeps the previous generation readable while concurrent generators publish complete clients', async () => {
    ensureApiClient()
    const previous = readlinkSync(generated)
    const original = readFileSync(join(generated, 'fetch.ts'), 'utf8')
    const failures: unknown[] = []
    const reader = setInterval(() => {
      try {
        const target = readlinkSync(generated)
        expect(readFileSync(join(frontend, 'src', target, 'fetch.ts'), 'utf8')).toBe(original)
        expect(readFileSync(join(frontend, 'src', target, '.fingerprint'), 'utf8')).toHaveLength(64)
      } catch (error) {
        failures.push(error)
      }
    }, 10)
    try {
      await Promise.all([generate(), generate(), generate()])
    } finally {
      clearInterval(reader)
    }
    expect(failures).toEqual([])
    expect(readFileSync(join(frontend, 'src', previous, 'fetch.ts'), 'utf8')).toBe(original)
  }, 120_000)

  it('removes generations older than a day, never the current one or anything else', () => {
    const dir = mkdtempSync(join(tmpdir(), 'opengym-prune-'))
    try {
      const old = new Date(Date.now() - 25 * 60 * 60 * 1000)
      const names = ['.generated-legacy-1234', '.generated-aaaaaa', '.generated-bbbbbb', '.generated-cccccc']
      for (const name of [...names, 'views']) {
        mkdirSync(join(dir, name))
        writeFileSync(join(dir, name, 'fetch.ts'), '')
        if (name !== '.generated-cccccc') utimesSync(join(dir, name), old, old)
      }
      symlinkSync('.generated-aaaaaa', join(dir, 'generated'), 'dir')
      pruneGenerations(dir)
      // bbbbbb went; aaaaaa is current, cccccc is new, the others are not generations.
      expect(readdirSync(dir).sort()).toEqual(
        ['.generated-aaaaaa', '.generated-cccccc', '.generated-legacy-1234', 'generated', 'views'].sort(),
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('leaves everything alone when there is no current generation', () => {
    const dir = mkdtempSync(join(tmpdir(), 'opengym-prune-'))
    try {
      mkdirSync(join(dir, '.generated-bbbbbb'))
      pruneGenerations(dir, Date.now() + 100 * 60 * 60 * 1000)
      expect(readdirSync(dir)).toEqual(['.generated-bbbbbb'])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('keeps the client it replaced for a day, however old that client was', async () => {
    ensureApiClient()
    const replaced = readlinkSync(generated)
    // Published two days ago and in use until now: a process may still be reading it.
    const old = new Date(Date.now() - 48 * 60 * 60 * 1000)
    utimesSync(join(frontend, 'src', replaced), old, old)
    await generate()
    expect(readlinkSync(generated)).not.toBe(replaced)
    expect(readFileSync(join(frontend, 'src', replaced, 'fetch.ts'), 'utf8').length).toBeGreaterThan(0)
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
      expect(readFileSync(join(generated, 'fetch.ts'), 'utf8').length).toBeGreaterThan(0)
    } finally {
      process.env.PATH = originalPath
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
