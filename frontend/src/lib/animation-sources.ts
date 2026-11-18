// @ts-nocheck
import { gifSrc } from './exercises.ts'

export function animationSources(ex, figure) {
  const builtin = ex?.gif ? gifSrc(ex, figure) : null
  return { still: false, sources: builtin ? [builtin] : [] }
}
