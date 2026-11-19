#!/usr/bin/env node
// Measures the production bundle (raw + gzip, per file and total) and, given a baseline,
// prints the difference. CI runs it in every pipeline and keeps the result as an artifact,
// so a merge request can fetch main's numbers and show what it adds — the one thing
// reviewers otherwise never see until a self-hoster asks why the app got slower.
//
//   node scripts/bundle-size.ts --out bundle-size.json              # measure dist/
//   node scripts/bundle-size.ts --compare baseline.json current.json # print the delta
//
// Report-only: growth is a review question, not a build failure.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'

const args = process.argv.slice(2)
const dist = fileURLToPath(new URL('../dist/', import.meta.url))

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
  )
}

interface Size {
  raw: number
  gzip: number
}

interface BundleSize {
  total: Size
  files: Record<string, Size>
}

function measure(): BundleSize {
  const files: Record<string, Size> = {}
  let raw = 0, gzip = 0
  for (const f of walk(dist)) {
    if (!/\.(js|css|html)$/.test(f)) continue
    const buf = readFileSync(f)
    const g = gzipSync(buf, { level: 9 }).length
    // Hashed chunk names change on every build; key by the stable part so deltas line up.
    const key = relative(dist, f).replace(/-[A-Za-z0-9_-]{8}\.(js|css)$/, '.$1')
    files[key] = { raw: buf.length, gzip: g }
    raw += buf.length
    gzip += g
  }
  return { total: { raw, gzip }, files }
}

function isSize(value: unknown): value is Size {
  return typeof value === 'object' && value !== null &&
    'raw' in value && typeof value.raw === 'number' &&
    'gzip' in value && typeof value.gzip === 'number'
}

function readBundleSize(path: string): BundleSize {
  const data: unknown = JSON.parse(readFileSync(path, 'utf8'))
  if (typeof data !== 'object' || data === null ||
    !('total' in data) || !isSize(data.total) ||
    !('files' in data) || typeof data.files !== 'object' || data.files === null) {
    throw new Error(`Invalid bundle size report: ${path}`)
  }
  const files: Record<string, Size> = {}
  for (const [name, value] of Object.entries(data.files)) {
    if (!isSize(value)) throw new Error(`Invalid file size in ${path}: ${name}`)
    files[name] = value
  }
  return { total: data.total, files }
}

const kb = (n: number) => (n / 1024).toFixed(1).padStart(8) + ' kB'
const delta = (a: number, b: number) => {
  const d = b - a
  if (!a) return '     (new)'
  const pct = ((d / a) * 100).toFixed(1)
  return (d >= 0 ? '+' : '') + (d / 1024).toFixed(1) + ' kB (' + (d >= 0 ? '+' : '') + pct + '%)'
}

const [command, firstPath, secondPath] = args
if (command === '--out' && firstPath) {
  const r = measure()
  writeFileSync(firstPath, JSON.stringify(r, null, 2))
  console.log(`bundle: ${kb(r.total.raw).trim()} raw, ${kb(r.total.gzip).trim()} gzip, ${Object.keys(r.files).length} files`)
} else if (command === '--compare' && firstPath && secondPath) {
  let base: BundleSize | null
  try { base = readBundleSize(firstPath) } catch { base = null }
  const cur = readBundleSize(secondPath)
  if (!base) {
    console.log('no baseline from main available — nothing to compare against')
    process.exit(0)
  }
  console.log('bundle size vs main (gzip):')
  const names = new Set([...Object.keys(base.files), ...Object.keys(cur.files)])
  for (const n of [...names].sort()) {
    const a = base.files[n]?.gzip ?? 0, b = cur.files[n]?.gzip ?? 0
    if (a === b) continue
    console.log(`  ${n.padEnd(40)} ${kb(a)} -> ${kb(b)}   ${b ? delta(a, b) : '(removed)'}`)
  }
  console.log(`  ${'TOTAL'.padEnd(40)} ${kb(base.total.gzip)} -> ${kb(cur.total.gzip)}   ${delta(base.total.gzip, cur.total.gzip)}`)
  const growth = (cur.total.gzip - base.total.gzip) / base.total.gzip
  if (growth > 0.1) console.log(`\n⚠ the gzipped bundle grew by ${(growth * 100).toFixed(1)}% — worth a look in review`)
} else {
  console.error('usage: bundle-size.ts --out FILE | --compare BASE CURRENT')
  process.exit(2)
}
