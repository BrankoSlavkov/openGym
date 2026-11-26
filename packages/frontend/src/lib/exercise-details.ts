// The steps and descriptions of 5,000+ exercises are too big to sit in the bundle every screen
// loads, so they come in their own chunk the first time an exercise's details are shown. Until
// it lands the readers return the exercise's own (a custom exercise or an older plan file carries
// its own `st` / `desc`), and useExerciseDetails() re-renders whoever asked once it has.
import { useSyncExternalStore } from 'react'

type Ex = { id?: string; st?: string[]; desc?: string } | null | undefined

let steps: Record<string, string[]> | null = null
let descs: Record<string, string> | null = null
let asked = false
let version = 0
const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

async function load() {
  const get = async <T>(imp: () => Promise<{ default: T }>): Promise<T | null> => {
    try {
      return (await imp()).default
    } catch {
      return null
    }
  }
  const [st, desc] = await Promise.all([
    get(() => import('../instr/en.ts')),
    get(() => import('../exercise-desc/en.ts')),
  ])
  steps = st || steps
  descs = desc || descs
  if (steps && descs) clearRetry()
  else detailsFailed()
  version++
  notify()
}

const ask = () => {
  if (asked) return
  asked = true
  void load()
}

// A load that failed (offline, before the worker had the chunk): the next reader to ask after a
// pause tries again, and so does the browser coming back online. Not at once: every render asks,
// and offline every try fails at once.
let retryTimer: ReturnType<typeof setTimeout> | null = null
let onOnline: (() => void) | null = null
function clearRetry() {
  if (retryTimer) clearTimeout(retryTimer)
  retryTimer = null
  if (onOnline && typeof globalThis.removeEventListener === 'function')
    globalThis.removeEventListener('online', onOnline)
  onOnline = null
}
function detailsFailed(retryMs = 20000) {
  clearRetry()
  retryTimer = setTimeout(() => {
    clearRetry()
    asked = false
  }, retryMs)
  if (typeof globalThis.addEventListener === 'function') {
    onOnline = () => {
      clearRetry()
      asked = false
      ask()
    }
    globalThis.addEventListener('online', onOnline)
  }
}

/** The exercise's steps: the catalogue's, else its own. */
export const instrFor = (ex: Ex): string[] => {
  if (!ex) return []
  if (!steps) ask()
  return (steps && ex.id && steps[ex.id]) || ex.st || []
}

/** A sentence or two on what the exercise is. Empty for exercises nobody has described yet. */
export const descFor = (ex: Ex): string => {
  if (!ex) return ''
  if (!descs) ask()
  return (descs && ex.id && descs[ex.id]) || ex.desc || ''
}

/** Calls `fn` whenever the steps and descriptions (re)load; returns the unsubscribe. */
export function subscribeExerciseDetails(fn: () => void): () => void {
  subs.add(fn)
  return () => {
    subs.delete(fn)
  }
}

/** Counts the loads so far: a reader that compares it knows when to read again. */
export const exerciseDetailsVersion = (): number => version

/** Re-renders the calling component once the steps and descriptions have loaded. */
export function useExerciseDetails(): number {
  return useSyncExternalStore(subscribeExerciseDetails, exerciseDetailsVersion)
}
