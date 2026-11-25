// Solid 2 rules for the migration (migration-plan.md, "Solid 2 rules").
//
//   node scripts/solid-check.ts          checks every Solid file under src/, exits 1 on a finding
//
// A Solid file is `*.solid.tsx` / `*.solid.ts`, or any `.ts` under src/solid/, src/primitives/ or src/data/.
// The checks are textual (no type information), so each one targets a pattern that has exactly
// one meaning in Solid code. A line can opt out with `// solid-check-ignore: <reason>`.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface Finding {
  file: string
  line: number
  rule: string
  message: string
}

/** Solid-only directories: plain `.ts` here is Solid code too. */
const SOLID_DIRS = ['src/solid/', 'src/primitives/', 'src/data/']
/** The one module that may import React components: it mounts them inside Solid (S4). */
const ISLAND_LOADERS = new Set(['src/solid/ReactIsland.solid.tsx'])
const MAX_LINES = 300

const BANNED_MODULES = [/^react(?:-dom)?(?:\/|$)/, /^@tanstack\//, /^zustand(?:\/|$)/]

/** Solid 1 names that are gone or renamed in Solid 2, imported from solid-js or @solidjs/web. */
const REMOVED: Record<string, string> = {
  Index: '<For keyed={false}>',
  Suspense: '<Loading>',
  ErrorBoundary: '<Errored>',
  SuspenseList: '<Reveal>',
  onMount: 'onSettled',
  splitProps: 'omit',
  mergeProps: 'merge',
  createResource: 'an async createMemo, or query() from @solidjs/router',
  createAsync: 'createMemo over a query()',
  createAsyncStore: 'createProjection over a query()',
  batch: 'nothing (updates are batched); flush() where a read must see them',
  on: 'a split createEffect(compute, apply)',
  createComputed: 'createMemo or a split createEffect',
  createSelector: 'createProjection',
  produce: 'a draft setter',
  unwrap: 'snapshot',
  createMutable: 'createStore',
  modifyMutable: 'createStore',
  startTransition: 'nothing (transitions are built in)',
  useTransition: 'isPending',
  indexArray: 'mapArray',
  createDynamic: 'dynamic',
  useSubmission: 'useSubmissions().at(-1)',
}

export const isSolidFile = (rel: string) =>
  rel.endsWith('.solid.tsx') ||
  rel.endsWith('.solid.ts') ||
  (rel.endsWith('.ts') && SOLID_DIRS.some((d) => rel.startsWith(d)))

const isTest = (rel: string) => /\.test(?:-util)?\.tsx?$/.test(rel)

/** The argument count of the call whose `(` is at `open`, top-level commas counted. */
export function argCount(text: string, open: number): number {
  let depth = 0
  let args = 0
  let any = false
  let quote: string | null = null
  for (let i = open; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = null
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      quote = c
      any = true
      continue
    }
    if (c === '(' || c === '[' || c === '{') {
      depth++
      if (depth > 1) any = true
      continue
    }
    if (c === ')' || c === ']' || c === '}') {
      depth--
      if (depth === 0) return any ? args + 1 : 0
      continue
    }
    if (depth === 1 && c === ',') args++
    else if (depth >= 1 && !/\s/.test(c ?? '')) any = true
  }
  return args + 1
}

export function checkSource(rel: string, text: string): Finding[] {
  const out: Finding[] = []
  const lines = text.split('\n')
  const lineOf = (index: number) => text.slice(0, index).split('\n').length
  const ignored = (line: number) => /solid-check-ignore:/.test(lines[line - 1] ?? '')
  const add = (index: number, rule: string, message: string) => {
    const line = lineOf(index)
    if (!ignored(line)) out.push({ file: rel, line, rule, message })
  }

  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    const spec = m[1] ?? ''
    if (BANNED_MODULES.some((re) => re.test(spec)) && !ISLAND_LOADERS.has(rel))
      add(m.index, 'banned-import', `imports ${spec}`)
    if (spec.startsWith('.') && spec.endsWith('.tsx') && !spec.endsWith('.solid.tsx') && !ISLAND_LOADERS.has(rel))
      add(m.index, 'react-import', `imports the React module ${spec}; mount it through <ReactIsland>`)
  }

  for (const m of text.matchAll(
    /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*['"](solid-js|@solidjs\/web|@solidjs\/router)['"]/g,
  )) {
    for (const raw of (m[1] ?? '').split(',')) {
      const name =
        raw
          .trim()
          .split(/\s+as\s+/)[0]
          ?.trim() ?? ''
      const use = REMOVED[name]
      if (use) add(m.index, 'removed-api', `${name} is not Solid 2; use ${use}`)
    }
  }

  for (const m of text.matchAll(/\bcreateEffect\s*(?:<[^>]*>)?\s*\(/g)) {
    const open = m.index + m[0].length - 1
    if (argCount(text, open) < 2) add(m.index, 'effect-split', 'createEffect needs (compute, apply) in Solid 2')
  }

  if (rel.endsWith('.tsx')) {
    for (const m of text.matchAll(/\sclassList\s*=/g))
      add(m.index, 'class-list', 'classList is gone; use class={[...]}')
    for (const m of text.matchAll(/\sclassName\s*=/g)) add(m.index, 'class-name', 'use class, not className')
    for (const m of text.matchAll(/\suse:[\w-]+\s*=/g))
      add(m.index, 'directive', 'use: is gone; use ref={directive(x)}')
    for (const m of text.matchAll(/<\w+\.Provider\b/g))
      add(m.index, 'provider', 'Context.Provider is gone; the context is the provider: <Ctx value={...}>')
    for (const m of text.matchAll(/\son:[a-z]+\s*=|\soncapture:[a-z]+\s*=|\sattr:[\w-]+\s*=|\sbool:[\w-]+\s*=/g))
      add(m.index, 'namespace', 'on:/oncapture:/attr:/bool: are gone in Solid 2')
    for (const m of text.matchAll(/\bfunction\s+[A-Z]\w*\s*\(\s*\{|\bconst\s+[A-Z]\w*\s*(?::[^=]+)?=\s*\(\s*\{/g))
      add(m.index, 'props-destructure', 'destructured props lose reactivity; read props.x')
  }

  if (rel.endsWith('.solid.tsx') && !isTest(rel)) {
    const count = text.trimEnd().split('\n').length
    if (count > MAX_LINES) add(0, 'file-size', `${count} lines; split it (max ${MAX_LINES})`)
  }
  return out
}

function walk(dir: string, root: string, files: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'generated' || name.startsWith('.')) continue
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, root, files)
    else files.push(relative(root, path).split('\\').join('/'))
  }
  return files
}

export function checkTree(root: string): Finding[] {
  return walk(join(root, 'src'), root)
    .filter(isSolidFile)
    .flatMap((rel) => checkSource(rel, readFileSync(join(root, rel), 'utf8')))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const findings = checkTree(root)
  for (const f of findings) console.error(`${f.file}:${f.line}  ${f.rule}  ${f.message}`)
  if (findings.length) {
    console.error(`\n${findings.length} Solid 2 rule finding(s). See migration-plan.md "Solid 2 rules".`)
    process.exit(1)
  }
  console.log('Solid files follow the Solid 2 rules.')
}
