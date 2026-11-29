/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, onCleanup, runWithOwner, untrack, type Accessor } from 'solid-js'
import { revalidate } from '@solidjs/router'
import { listShared } from '../../data/community.solid.ts'
import type { ListSharedSort, SharedItem } from '../../generated/models/index.ts'
import { sharedError, sharedErrorFields } from '../../lib/shared-library.ts'
import { isListType } from './community-model.ts'

export function createBrowse(account: Accessor<string | null>, initialType: Accessor<string>) {
  const [type, setType] = createSignal(untrack(initialType))
  const [q, setQ] = createSignal('')
  const [sort, setSort] = createSignal<ListSharedSort>('new')
  const [mine, setMine] = createSignal(false)
  const [items, setItems] = createSignal<SharedItem[]>([])
  const [next, setNext] = createSignal<string | null>(null)
  const [loading, setLoading] = createSignal(true)
  const [error, setError] = createSignal('')
  let sequence = 0
  let disposed = false

  const request = createMemo(() => {
    const who = account()
    const kind = type()
    const yours = mine()
    return {
      who,
      type: isListType(kind) ? kind : undefined,
      q: q(),
      sort: sort(),
      lang: yours ? undefined : 'en',
      mine: yours ? '1' : undefined,
    }
  })
  const load = (more = false) => {
    const { who, ...filters } = request()
    if (disposed || !who) return
    const cursor = more ? (next() ?? undefined) : undefined
    if (more && !cursor) return
    const n = ++sequence
    const params = { ...filters, cursor }
    setLoading(true)
    setError('')
    if (!more) {
      setItems([])
      setNext(null)
    }
    const current = () => !disposed && n === sequence && who === account()
    // Keep the header, filters and list skeleton visible while the query resolves.
    void runWithOwner(null, () => {
      if (params.mine) revalidate(listShared.keyFor(params))
      return listShared(params)
    })
      .then((result) => {
        if (!current()) return
        setItems((previous) => (more ? [...previous, ...(result.items || [])] : result.items || []))
        setNext(result.next ?? null)
        setLoading(false)
      })
      .catch((e: unknown) => {
        if (!current()) return
        setError(sharedError(sharedErrorFields(e)))
        setLoading(false)
      })
  }

  createEffect(request, (params, previous) => {
    setNext(null)
    if (params.who !== previous?.who) {
      setItems([])
      setLoading(true)
      setError('')
    }
    if (!params.who) return
    // A beat after typing stops.
    const timer = setTimeout(() => load(), params.q ? 250 : 0)
    return () => {
      ++sequence
      clearTimeout(timer)
    }
  })
  onCleanup(() => {
    disposed = true
  })
  const shared = () => {
    if (mine()) load()
    else setMine(true)
  }
  return { type, setType, q, setQ, sort, setSort, mine, setMine, items, next, loading, error, load, shared }
}
