#!/usr/bin/env node
// Render the PDF exports of a stress-test profile (scripts/pdf/fixture.ts) with headless Chrome,
// in several paper sizes, and (with --check) assert that no exercise block, chart or
// list row is split across a page, that no heading is left alone at the bottom of a page and that
// nothing runs past the page edge. The check reads the PDF itself (scripts/pdf/check-pdf.py, PyMuPDF):
// the documents are rendered with invisible probe marks at the top and bottom of every block that
// must stay whole, and the check finds the page each mark landed on.
//
//   node scripts/pdf/render-samples.ts --out /tmp/pdf [--paper A4,Letter] [--check] [--png]
//
// Needs Node 22, a Chrome (CHROME=… or the Puppeteer cache) and, for --check/--png, python3 with
// PyMuPDF (pip install pymupdf). Runs one browser, one page at a time: light on the machine.
import { createServer } from 'vite'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { isPaper, launchChrome } from './chrome-pdf.ts'
import { addStressCase, STRESS_ROUTINE_ID, STRESS_WORKOUT_ID } from './fixture.ts'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '../..')
const arg = (name: string, def: string) => {
  const i = process.argv.indexOf('--' + name)
  return i < 0 ? def : (process.argv[i + 1] ?? def)
}
const flag = (name: string) => process.argv.includes('--' + name)
const out = resolve(arg('out', join(root, 'pdf-samples')))
const papers = arg('paper', 'A4').split(',').filter(Boolean)
const paperSizes = papers.filter(isPaper)
if (paperSizes.length !== papers.length) throw new Error('Paper sizes must be A4 or Letter')
const only = arg('only', '')
const owner = arg('owner', 'Ana Duarte')
mkdirSync(out, { recursive: true })

const server = await createServer({
  root, configFile: false, logLevel: 'error', appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  define: { __APP_VERSION__: JSON.stringify('dev') },
})
const { registerCustom } = await server.ssrLoadModule('/src/lib/exercises.ts') as typeof import('../../src/lib/exercises.ts')
const { buildDemoState } = await server.ssrLoadModule('/src/lib/demoSeed.ts') as typeof import('../../src/lib/demoSeed.ts')
const plan = await server.ssrLoadModule('/src/lib/plan-share.ts') as typeof import('../../src/lib/plan-share.ts')
const printPictures = await server.ssrLoadModule('/src/lib/print-pictures.ts') as typeof import('../../src/lib/print-pictures.ts')
const hasReport = existsSync(join(root, 'src/lib/report-print.ts'))
const report = hasReport ? await server.ssrLoadModule('/src/lib/report-print.ts') as typeof import('../../src/lib/report-print.ts') : null

// A fixed "now" keeps the samples comparable from run to run.
const S = addStressCase(buildDemoState())
registerCustom(S.customEx)
const W = S.workouts.find(w => w.id === STRESS_WORKOUT_ID)
if (!W) throw new Error('The PDF stress workout is missing')

// "With pictures" (#817) with a grey placeholder square in place of every exercise picture: the
// layout is checked and looked at without ever rendering the licensed media.
const pictures = await printPictures.loadPrintPictures(S, { placeholder: true })
const docs: [name: string, html: () => string][] = [
  ['plan-week', () => plan.planPrintHTML(S, owner, { probe: true })],
  ['plan-routine', () => plan.planPrintHTML(S, owner, { routineId: STRESS_ROUTINE_ID, probe: true })],
  ['plan-week-pics', () => plan.planPrintHTML(S, owner, { probe: true, pictures })],
  ['plan-routine-pics', () => plan.planPrintHTML(S, owner, { routineId: STRESS_ROUTINE_ID, probe: true, pictures })],
]
if (report) {
  docs.push(['workout', () => report.workoutPrintHTML(S, W, { owner, probe: true })])
  docs.push(['report-7d', () => report.reportPrintHTML(S, { range: '7d', owner, probe: true })])
  docs.push(['report-4w', () => report.reportPrintHTML(S, { range: '4w', owner, probe: true })])
  docs.push(['report-3m', () => report.reportPrintHTML(S, { range: '3m', owner, probe: true })])
}

const chrome = await launchChrome()
const made = []
try {
  for (const [name, html] of docs) {
    if (only && !only.split(',').includes(name)) continue
    const file = join(out, `${name}.html`)
    writeFileSync(file, html())
    for (const paper of paperSizes) {
      const pdf = join(out, `${name}-${paper}.pdf`)
      await chrome.print('file://' + file, pdf, { paper })
      made.push(pdf)
      console.log('wrote', pdf)
    }
  }
} finally {
  await chrome.close()
  await server.close()
}

if (flag('check') || flag('png')) {
  const args = [join(here, 'check-pdf.py'), ...(flag('png') ? ['--png'] : []), ...(flag('check') ? [] : ['--no-check']), ...made]
  const r = spawnSync('python3', args, { stdio: 'inherit' })
  process.exit(r.status ?? 1)
}
