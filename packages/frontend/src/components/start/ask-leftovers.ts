// "You didn’t get to N exercises last time" (#985), asked on Start before the session begins: with
// them first, or just today's plan. On the Solid menu sheet (migration-plan.md, B8).
import type { Leftovers } from '../../lib/leftovers.ts'
import { menuSheet } from '../sheets/MenuSheet.solid.tsx'
import { answered, leftFrom, leftoversLabel, startWithLeftovers } from './leftovers-start.ts'
import { startOrPreview } from './start-sheets.ts'

export function askLeftovers(left: Leftovers, ids: string[]) {
  const n = left.ex.length
  menuSheet({
    title: n === 1 ? `You didn’t get to ${n} exercise last time` : `You didn’t get to ${n} exercises last time`,
    subtitle: leftFrom(left),
    items: [
      {
        icon: 'play',
        label: leftoversLabel(n),
        sub: 'Then today’s plan, as usual',
        onClick: () => startWithLeftovers(left, ids),
      },
      {
        icon: 'skipForward',
        label: 'Just today’s plan',
        sub: 'Let them go. No one’s counting.',
        onClick: () => {
          answered(left)
          startOrPreview(ids)
        },
      },
    ],
  })
}
