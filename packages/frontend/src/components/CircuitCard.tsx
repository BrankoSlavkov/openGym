// A circuit's card in the workout (lib/circuit.ts): what the group is ("EMOM · every 1:00, 10
// times"), how it stands (ready, running, done with its score), and the one button that opens
// the full-screen player (components/CircuitPlayer.solid.tsx). The sets below it stay the usual rows,
// filled in by the clock as the stations finish, and can be fixed by hand afterwards. The words are
// circuit-card-model.ts, shared with the Solid card (CircuitCard.solid.tsx).
import * as stylex from '@stylexjs/stylex'
import { styles } from './CircuitCard.styles.ts'
import { useStore } from '../store/useStore.ts'
import { useCircuit } from '../store/useCircuit.ts'
import { circuitCardView, circuitResultsView } from './circuit-card-model.ts'
import Icon from './Icon.tsx'
import { Button } from './ui.tsx'
import type { Workout } from '../lib/domain-types.ts'

export default function CircuitCard({ unit }: { unit: readonly number[] }) {
  const A = useStore((s) => s.S.active)
  const run = useCircuit((s) => s.run)
  const card = circuitCardView(A, run, unit)
  if (!card) return null
  return (
    <div className="cc" data-circuit-card>
      <Icon name="stopwatch" style={{ fontSize: 22, color: 'var(--acc-ink)', flex: 'none' }} />
      <div className={'cc-m ' + stylex.props(styles.ccM).className}>
        <span className={'cc-t ' + stylex.props(styles.ccT).className}>{card.line}</span>
        <span className={'cc-s ' + stylex.props(styles.ccS).className}>{card.sub}</span>
      </div>
      <Button
        size="sm"
        variant={card.variant}
        icon={card.icon}
        onClick={() => useCircuit.getState().openAt(card.first)}
      >
        {card.action}
      </Button>
    </div>
  )
}

/**
 * A saved workout's circuits (history detail, the finish summary): what each one scored, its
 * round times, and how that compares with the same circuit the time before.
 */
export function CircuitResults({ w }: { w: Workout }) {
  const workouts = useStore((s) => s.S.workouts)
  const list = circuitResultsView(w, workouts)
  if (!list.length) return null
  return (
    <div className={'cr ' + stylex.props(styles.cr).className} data-circuit-results>
      {list.map((c, k) => (
        <div key={k} className={'cr-i ' + stylex.props(styles.crI).className}>
          <div className={'cr-h ' + stylex.props(styles.crH).className}>
            <Icon name="stopwatch" />
            <span>{c.title}</span>
          </div>
          <div className={'cr-v ' + stylex.props(styles.crV).className}>{c.score}</div>
          {c.rounds && <div className="cr-s">{c.rounds}</div>}
          {c.cmp && <div className="cr-s accent">{c.cmp}</div>}
        </div>
      ))}
    </div>
  )
}
