import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseSync, transformFromAstSync, types as t } from '@babel/core'
import { normalizePath, type Plugin } from 'vite'

// Selector modules retain structural selectors and named animations. Their
// declarations are compiled by StyleX and emitted in the original cascade
// slots. Component code can use ordinary atomic StyleX for local styles.
const src = fileURLToPath(new URL('../src/', import.meta.url))
const index = normalizePath(join(src, 'index.css'))
const slot = /\/\* stylex-selectors: (\d+) \*\//g
const moduleSuffix = '.selectors.styles.ts'
const testModule = 'virtual:opengym-selector-css'

type Atom = [string, { ltr: string; rtl?: string | null }, number]
type Rule = { order: number; css: string }

function modules(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return modules(path)
    return entry.name.endsWith(moduleSuffix) ? [path] : []
  })
}

function compileModule(filename: string): Rule[] {
  const source = readFileSync(filename, 'utf8')
  // The selector files use plain static expressions. Parse them without executing
  // application code in the build process.
  const ast = parseSync(source, { filename, configFile: false, babelrc: false })
  if (!ast) throw new Error(`Could not parse ${filename}`)
  const declaration = (name: string) => {
    for (const statement of ast.program.body) {
      const node = t.isExportNamedDeclaration(statement) ? statement.declaration : statement
      if (!t.isVariableDeclaration(node)) continue
      for (const variable of node.declarations) if (t.isIdentifier(variable.id, { name })) return variable.init
    }
    throw new Error(`Missing ${name} in ${filename}`)
  }

  const create = declaration('selectorStyles')
  const definitions = t.isCallExpression(create) ? create.arguments[0] : undefined
  const rules = declaration('selectors')
  if (!t.isObjectExpression(definitions) || !t.isArrayExpression(rules))
    throw new Error(`Expected static StyleX definitions and selectors in ${filename}`)

  // Compile each declaration independently so the legacy selector cascade keeps
  // its original ordering, including shorthand/longhand pairs and fallbacks.
  const members = new Map<string, string[]>()
  const atoms = new Map<string, { id: string; atom: t.ObjectProperty }>()
  const outputProps = new Map<string, string>()
  const important = new Set<string>()
  for (const entry of definitions.properties) {
    if (!t.isObjectProperty(entry) || !t.isIdentifier(entry.key) || !t.isObjectExpression(entry.value))
      throw new Error(`Invalid StyleX style in ${filename}`)
    const ids: string[] = []
    for (const prop of entry.value.properties) {
      if (!t.isObjectProperty(prop)) throw new Error(`Expected a static declaration in ${filename}`)
      const key = source.slice(prop.start ?? 0, prop.end ?? 0)
      let item = atoms.get(key)
      if (!item) {
        const id = `atom${atoms.size}`
        // StyleX reserves `all` because it invalidates ordinary atomic merges.
        // This selector keeps its original reset position in the cascade.
        const declaration = t.isIdentifier(prop.key, { name: 'all' })
          ? t.objectProperty(t.stringLiteral('--opengym-all-reset'), prop.value)
          : prop
        item = { id, atom: t.objectProperty(t.identifier(id), t.objectExpression([declaration])) }
        if (t.isIdentifier(prop.key) && ['all', 'inlineSize', 'blockSize'].includes(prop.key.name)) {
          outputProps.set(
            id,
            prop.key.name.replace(/[A-Z]/g, (char) => '-' + char.toLowerCase()),
          )
        }
        if (t.isStringLiteral(prop.value) && prop.value.value.endsWith('!important')) important.add(id)
        atoms.set(key, item)
      }
      ids.push(item.id)
    }
    if (members.has(entry.key.name)) throw new Error(`Duplicate StyleX style ${entry.key.name} in ${filename}`)
    members.set(entry.key.name, ids)
  }

  const stylexAst = t.file(
    t.program([
      t.importDeclaration([t.importNamespaceSpecifier(t.identifier('stylex'))], t.stringLiteral('@stylexjs/stylex')),
      t.exportNamedDeclaration(
        t.variableDeclaration('const', [
          t.variableDeclarator(
            t.identifier('styles'),
            t.callExpression(t.memberExpression(t.identifier('stylex'), t.identifier('create')), [
              t.objectExpression([...atoms.values()].map(({ atom }) => atom)),
            ]),
          ),
        ]),
      ),
    ]),
  )
  const compiled = transformFromAstSync(stylexAst, source, {
    filename,
    configFile: false,
    babelrc: false,
    code: false,
    ast: true,
    plugins: [[fileURLToPath(import.meta.resolve('@stylexjs/babel-plugin')), { runtimeInjection: false, styleResolution: 'application-order' }]],
  })
  const metadata = compiled?.metadata as { stylex?: Atom[] } | undefined
  const byClass = new Map(
    (metadata?.stylex ?? []).map(([key, atom]) => [key, atom.ltr.slice(atom.ltr.indexOf('{') + 1, -1)]),
  )
  const exported = compiled?.ast?.program.body.find((statement) => t.isExportNamedDeclaration(statement))
  const atomObject =
    t.isExportNamedDeclaration(exported) && t.isVariableDeclaration(exported.declaration)
      ? exported.declaration.declarations[0]?.init
      : undefined
  if (!t.isObjectExpression(atomObject)) throw new Error(`StyleX did not compile ${filename}`)

  const declarations = new Map<string, string>()
  for (const atom of atomObject.properties) {
    if (!t.isObjectProperty(atom) || !t.isIdentifier(atom.key) || !t.isObjectExpression(atom.value))
      throw new Error(`Invalid compiled StyleX declaration in ${filename}`)
    const id = atom.key.name
    const property = outputProps.get(id)
    const values = atom.value.properties.flatMap((field) => {
      if (!t.isObjectProperty(field) || !t.isStringLiteral(field.value)) return []
      const value = byClass.get(field.value.value)
      if (!value) throw new Error(`Missing StyleX atom ${field.value.value} in ${filename}`)
      const css = property ? value.replace(/^[^:]+/, property) : value
      return important.has(id) && !css.endsWith('!important') ? css + '!important' : css
    })
    declarations.set(id, values.join(';'))
  }

  function render(node: t.Node | null | undefined, indent = ''): string {
    if (!t.isArrayExpression(node)) throw new Error(`Invalid selector in ${filename}`)
    const [head, body, multiline] = node.elements
    if (!t.isStringLiteral(head)) throw new Error(`Missing selector in ${filename}`)
    if (t.isArrayExpression(body) && body.elements.every((child) => t.isArrayExpression(child))) {
      const prefix = t.isBooleanLiteral(multiline, { value: true }) ? indent + '  ' : ''
      const rules = body.elements.map((child) => prefix + render(child, prefix))
      return prefix ? `${head.value}{\n${rules.join('\n')}\n${indent}}` : `${head.value}{${rules.join('')}}`
    }
    const refs = t.isArrayExpression(body) ? body.elements : [body]
    const css = refs.flatMap((ref) => {
      if (
        !t.isMemberExpression(ref) ||
        ref.computed ||
        !t.isIdentifier(ref.object, { name: 'selectorStyles' }) ||
        !t.isIdentifier(ref.property)
      ) {
        throw new Error(`Missing StyleX reference for ${head.value} in ${filename}`)
      }
      const name = ref.property.name
      const ids = members.get(name)
      if (!ids) throw new Error(`Unknown StyleX reference ${name} in ${filename}`)
      return ids.map((id) => {
        const value = declarations.get(id)
        if (!value) throw new Error(`StyleX did not emit ${id} (${name}) in ${filename}`)
        return value
      })
    })
    return `${head.value}{${css.join(';')}}`
  }

  return rules.elements.map((node) => {
    if (!t.isArrayExpression(node)) throw new Error(`Invalid selector group in ${filename}`)
    const [order, entry] = node.elements
    if (!t.isNumericLiteral(order)) throw new Error(`Missing cascade order in ${filename}`)
    return { order: order.value, css: render(entry) }
  })
}

export function compileSelectorStyles(css = readFileSync(index, 'utf8'), files = modules(src)) {
  const groups = new Map<number, string>()
  for (const file of files) {
    for (const { order, css } of compileModule(file)) {
      if (groups.has(order)) throw new Error(`Duplicate StyleX cascade position ${order}`)
      groups.set(order, css)
    }
  }
  const ordered = [...groups].sort(([a], [b]) => a - b)
  let start = 0
  const rendered = css.replace(slot, (_, end: string) => {
    const stop = Number(end)
    const output: string[] = []
    while (start < ordered.length) {
      const entry = ordered[start]
      if (!entry || entry[0] > stop) break
      output.push(entry[1])
      start++
    }
    return output.join('\n')
  })
  if (start !== ordered.length) throw new Error('Unrendered selector styles')
  return rendered
}

export function selectorStylesPlugin(): Plugin {
  const files = modules(src)
  let testCss: string | undefined
  return {
    name: 'opengym-selector-styles',
    enforce: 'pre',
    resolveId(id) {
      if (id === testModule) return '\0' + id
    },
    load(id) {
      if (id !== '\0' + testModule) return
      testCss ??= compileSelectorStyles(undefined, files)
      return `export default ${JSON.stringify(testCss)}`
    },
    transform(css, id) {
      if (id.split('?')[0] !== index) return
      files.forEach((file) => this.addWatchFile(file))
      return compileSelectorStyles(css, files)
    },
    handleHotUpdate({ file, server }) {
      if (normalizePath(file) === index || file.endsWith(moduleSuffix)) testCss = undefined
      if (!file.endsWith(moduleSuffix)) return
      const stylesheet = server.moduleGraph.getModuleById(index)
      if (stylesheet) return [stylesheet]
    },
  }
}
