// Owner's call (1.3.10): an empty value reads as an en dash, "–", never the em dash "—", which
// the app's copy no longer uses anywhere. Stats tiles, the Coach's tiles, the admin counts and a
// per-side set label's untouched side ("R –") all show one; a new one written as '—' fails here.
import { describe, expect, it } from 'vite-plus/test'
import { readdirSync, readFileSync, statSync, type PathOrFileDescriptor } from 'node:fs'
import { join } from 'node:path'

const SRC = join(process.cwd(), 'src')
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    // `.generated-*`: the API client's old generations (scripts/api-client.ts), not app code.
    if (statSync(p).isDirectory())
      return n.startsWith('.') || ['locales', 'instr', 'exercise-names'].includes(n) ? [] : files(p)
    return /\.(ts|tsx)$/.test(n) && !/\.test\./.test(n) ? [p] : []
  })

describe('empty-value placeholders', () => {
  it('are an en dash in every source file', () => {
    const offenders = files(SRC).flatMap((p) =>
      readFileSync(p, 'utf8')
        .split('\n')
        .map((line, i) => (/(['"`])—\1/.test(line) ? `${p.slice(SRC.length + 1)}:${i + 1}` : null))
        .filter(Boolean),
    )
    expect(offenders).toEqual([])
  })
})
