import { gifSrc } from './exercises.ts'
import type { Exercise } from './domain-types.ts'

export interface AnimationSources {
  still: boolean
  sources: string[]
}

export function animationSources(ex: Exercise | null | undefined, figure?: string | null): AnimationSources {
  const builtin: string | null = ex && 'gif' in ex && ex.gif ? gifSrc(ex, figure) : null
  return { still: false, sources: builtin ? [builtin] : [] }
}
