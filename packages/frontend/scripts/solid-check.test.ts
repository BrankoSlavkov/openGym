import { describe, expect, it } from 'vite-plus/test'
import { argCount, checkSource, isTypeScriptFile } from './solid-check.ts'

const rules = (rel: string, text: string) => checkSource(rel, text).map((f) => f.rule)

describe('solid-check', () => {
  it('includes TypeScript and TSX source and tests', () => {
    expect(isTypeScriptFile('src/views/Home.tsx')).toBe(true)
    expect(isTypeScriptFile('src/lib/onerm.ts')).toBe(true)
    expect(isTypeScriptFile('src/views/Home.test.tsx')).toBe(true)
    expect(isTypeScriptFile('src/app.css')).toBe(false)
  })

  it('counts top-level arguments', () => {
    const at = (s: string) => argCount(s, s.indexOf('('))
    expect(at('f()')).toBe(0)
    expect(at('f(() => { a(1, 2) })')).toBe(1)
    expect(at('f(() => x(), (v) => { y(v) })')).toBe(2)
    expect(at("f('a,b')")).toBe(1)
  })

  it('refuses React, TanStack and zustand imports', () => {
    expect(rules('src/a.tsx', "import { useState } from 'react'")).toEqual(['banned-import'])
    expect(rules('src/a.tsx', "import { create } from 'zustand'")).toEqual(['banned-import'])
    expect(rules('src/a.tsx', "import { useQuery } from '@tanstack/solid-query'")).toEqual(['banned-import'])
  })

  it('allows local components in static and dynamic imports', () => {
    expect(rules('src/a.tsx', "import Home from './views/Home.tsx'")).toEqual([])
    expect(rules('src/a.tsx', "const m = import('./views/Home.tsx')")).toEqual([])
  })

  it('names the Solid 2 replacement of a removed API', () => {
    const [f] = checkSource('src/a.tsx', "import { onMount, createSignal, Index as I } from 'solid-js'")
    expect(f?.message).toMatch(/onSettled/)
    expect(rules('src/a.tsx', "import { onMount, Index as I } from 'solid-js'")).toEqual(['removed-api', 'removed-api'])
    expect(rules('src/a.tsx', "import { createSignal, For, Show } from 'solid-js'")).toEqual([])
  })

  it('wants split effects', () => {
    expect(rules('src/a.tsx', 'createEffect(() => { el.title = name() })')).toEqual(['effect-split'])
    expect(rules('src/a.tsx', 'createEffect(() => name(), (v) => { el.title = v })')).toEqual([])
  })

  it('catches Solid 1 and React JSX habits', () => {
    expect(rules('src/a.tsx', '<div classList={{ a: b() }} />')).toEqual(['class-list'])
    expect(rules('src/a.tsx', '<div className="a" />')).toEqual(['class-name'])
    expect(rules('src/a.tsx', '<Theme.Provider value="dark" />')).toEqual(['provider'])
    expect(rules('src/a.tsx', '<div use:tooltip={x} />')).toEqual(['directive'])
    expect(rules('src/a.tsx', 'function Row({ item }: RowProps) {}')).toEqual(['props-destructure'])
    expect(rules('src/a.tsx', 'const Row = ({ item }: RowProps) => null')).toEqual(['props-destructure'])
    expect(rules('src/a.tsx', 'function Row(props: RowProps) {}')).toEqual([])
  })

  it('lets a line opt out with a reason', () => {
    expect(rules('src/a.tsx', "import x from 'react' // solid-check-ignore: types only")).toEqual([])
  })

  it('keeps Solid components to 300 lines', () => {
    expect(rules('src/a.tsx', 'x\n'.repeat(301))).toEqual(['file-size'])
    expect(rules('src/a.test.tsx', 'x\n'.repeat(301))).toEqual([])
  })
})
