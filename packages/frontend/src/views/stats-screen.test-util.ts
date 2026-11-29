// The Stats tests' shared steps (migration-plan.md, D5b): draw the screen on a profile, and read its
// charts as a person does, by their tooltips.
import { createComponent } from 'solid-js'
import type { AppState } from '../lib/domain-types.ts'
import { useStore } from '../store/useStore.ts'
import { $$ } from '../test-dom.test-util.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { legacyProfileFixture } from './profile.test-util.ts'
import Stats from './Stats.solid.tsx'

/** Draws Stats for a profile (a partial one, as an old document is). */
export function drawStats(root: TestRoot, S: AppState) {
  useStore.setState({ S: legacyProfileFixture(S), user: null })
  interact(() => root.render(() => createComponent(Stats, {})))
}

/** The card with this heading. */
export function cardNamed(host: ParentNode, title: string) {
  const card = $$(host, '.card').find((c) => c.querySelector('h2')?.textContent.trim() === title)
  if (!card) throw new Error('no card named ' + title)
  return card
}
export const exerciseCard = (host: ParentNode) => cardNamed(host, 'Exercise progress')

/** What each point of the line chart in `scope` says when it is pointed at, oldest first. */
export function chartTips(scope: ParentNode): string[] {
  const svg = scope.querySelector('.chart-i svg')
  if (!svg) return []
  const line = svg.querySelector('polyline')?.getAttribute('points') ?? ''
  const xs = [
    ...line.split(' ').map((xy) => Number(xy.split(',')[0])),
    ...$$(svg, 'circle').map((c) => Number(c.getAttribute('cx'))),
  ].filter(Number.isFinite)
  const tips = [...new Set(xs)]
    .sort((a, b) => a - b)
    .map((clientX) => {
      interact(() => svg.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX })))
      return scope.querySelector('.ctip')?.textContent ?? ''
    })
  interact(() => svg.parentElement?.dispatchEvent(new MouseEvent('mouseleave')))
  return tips
}

/** The value each point shows ("12 Sep · 80 kg · RIR 2" → 80). */
export const chartValues = (scope: ParentNode) => chartTips(scope).map((tip) => parseFloat(tip.split(' · ')[1] ?? ''))
/** The unit those values are in. */
export const chartUnit = (scope: ParentNode) => chartTips(scope)[0]?.split(' · ')[1]?.replace(/^\S+ /, '')
