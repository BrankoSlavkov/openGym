// Codemod: React test calls to src/test-mount.ts (migration-plan.md, S2).
//
//   node scripts/codemods/test-mount.ts [files...]    rewrites the given test files (default: all of src/)
//
// Also for tests ported from upstream, which arrive written against React:
//   createRoot(host)          -> mountRoot(host)          (type Root -> TestRoot)
//   await act(...)            -> await interactAsync(...)
//   act(async () => ...)      -> interactAsync(async () => ...)
//   act(...)                  -> interact(...)
//   globalThis["IS_REACT_ACT_ENVIRONMENT"] = true   -> removed (test-mount.ts sets it)
// and the imports to match. Idempotent: a converted file is left as it is.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontend = fileURLToPath(new URL('../..', import.meta.url))
const helper = join(frontend, 'src/test-mount.ts')

export function convert(text: string, file: string): string {
  // A file with an `act` of its own (store tests run several tabs) is not React's.
  if (/\bfunction act\b|\bconst act\s*=/.test(text)) return text
  let s = text
  const hadRoot = /from 'react-dom\/client'/.test(s) && /\bcreateRoot\b/.test(s)
  const hadContainer = /import \{[^}]*\btype Container\b[^}]*\} from 'react-dom\/client'/.test(s)

  // act -> interactAsync / interact (the order matters: the specific forms first)
  s = s.replace(/\bawait act\(/g, 'await interactAsync(')
  s = s.replace(/(?<![\w.])act\(\s*async\b/g, (m) => m.replace(/^act\(/, 'interactAsync('))
  s = s.replace(/(?<![\w.])act\(/g, 'interact(')

  // the act environment flag: test-mount.ts sets it for every file
  s = s.replace(/^[ \t]*globalThis\[["']IS_REACT_ACT_ENVIRONMENT["']\]\s*=\s*true;?[ \t]*\n/gm, '')
  s = s.replace(/globalThis\[["']IS_REACT_ACT_ENVIRONMENT["']\]\s*=\s*true;?\s*/g, '')

  // react: drop `act` from the import
  s = s.replace(/import (React, )?\{([^}]*)\} from 'react'\n/g, (line, def: string | undefined, names: string) => {
    const kept = names
      .split(',')
      .map((n) => n.trim())
      .filter((n) => n && n !== 'act')
    if (kept.length) return `import ${def ?? ''}{ ${kept.join(', ')} } from 'react'\n`
    return def ? `import React from 'react'\n` : ''
  })

  if (hadRoot) {
    s = s.replace(/\bcreateRoot\(/g, 'mountRoot(')
    s = s.replace(/import\('react-dom\/client'\)\.Root\b/g, 'TestRoot')
    s = s.replace(/import \{([^}]*)\} from 'react-dom\/client'\n/, (line, names: string) => {
      const list = names.split(',').map((n) => n.trim())
      const kept = list.filter((n) => n && n !== 'createRoot' && n !== 'type Root' && n !== 'type Container')
      return kept.length ? `import { ${kept.join(', ')} } from 'react-dom/client'\n` : ''
    })
    s = s.replace(/(?<![\w.'"])Root\b(?!\s*[:(])/g, 'TestRoot')
  }

  const used = ['interact', 'interactAsync', 'mountRoot'].filter((n) => new RegExp(`\\b${n}\\(`).test(s))
  const types = [/\bTestRoot\b/.test(s) && 'TestRoot', hadContainer && 'Container'].filter((t): t is string => !!t)
  const already = /from '[./]*test-mount\.ts'/.test(s)
  if ((used.length || types.length) && !already) {
    let rel = relative(dirname(file), helper).split('\\').join('/')
    if (!rel.startsWith('.')) rel = './' + rel
    const names = [...used, ...types.map((t) => 'type ' + t)].join(', ')
    const importLine = `import { ${names} } from '${rel}'\n`
    // after the last import at the top of the file
    const imports = [...s.matchAll(/^import [^\n]*\n/gm)]
    const last = imports.at(-1)
    if (last && last.index !== undefined) {
      const at = last.index + last[0].length
      s = s.slice(0, at) + importLine + s.slice(at)
    } else s = importLine + s
  }
  return s
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'generated') continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.test(?:-util)?\.tsx?$/.test(name) || /\.test-util\.tsx?$/.test(name)) out.push(p)
  }
  return out
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2).map((a) => resolve(a))
  const files = args.length ? args : walk(join(frontend, 'src'))
  let changed = 0
  for (const f of files) {
    if (f === helper) continue
    const before = readFileSync(f, 'utf8')
    const after = convert(before, f)
    if (after !== before) {
      writeFileSync(f, after)
      changed++
    }
  }
  console.log(`test-mount codemod: ${changed} of ${files.length} files changed`)
}
