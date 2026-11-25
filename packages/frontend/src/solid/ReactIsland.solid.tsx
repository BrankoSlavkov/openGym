/** @jsxImportSource @solidjs/web */
// A React component drawn inside the Solid app (migration-plan.md, S4). The shell is Solid; the
// screens and controls that are still React each get a React root of their own, here:
//
//   <ReactIsland component={Home} />
//   <ReactIsland component={TabBar} props={{ onStart, onPick }} />
//
// The island re-renders its React tree when `component` or `props` change (props are read as a
// whole, so pass a fresh object when one value in it changes). Every island has the app's
// QueryClient, so React Query hooks work in it; `wrap` adds providers of its own (a page's params).
// The element is `display: contents`, so the React tree lays out as if the island were not there.
// Removed in F1, when nothing React is left.
import { createEffect, onCleanup } from 'solid-js'
import { createElement, type ComponentType, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '../lib/query-client.ts'

export interface ReactIslandProps<P extends object> {
  component: ComponentType<P>
  props?: P
  /** Providers around the component, innermost last: (node) => <PageProvider ...>{node}</PageProvider> */
  wrap?: (node: ReactNode) => ReactNode
}

export function ReactIsland<P extends object>(props: ReactIslandProps<P>) {
  let root: Root | null = null
  const attach = (el: HTMLDivElement) => {
    root = createRoot(el)
  }
  createEffect(
    () => ({ component: props.component, values: props.props, wrap: props.wrap }),
    ({ component, values, wrap }) => {
      const node = createElement(component, (values ?? {}) as P)
      root?.render(createElement(QueryClientProvider, { client: queryClient }, wrap ? wrap(node) : node))
    },
  )
  onCleanup(() => {
    const r = root
    root = null
    r?.unmount()
  })
  return <div ref={attach} style={{ display: 'contents' }} />
}

// A React element as a component, for ReactNodeIsland.
const NodeOf = (p: { node: ReactNode }) => p.node

/** Already-made React content (a React sheet's `render(close)`) in an island. */
export function ReactNodeIsland(props: { node: ReactNode }) {
  return <ReactIsland component={NodeOf} props={{ node: props.node }} />
}
