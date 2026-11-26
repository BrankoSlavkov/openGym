/** @jsxImportSource @solidjs/web */
// A circuit's card in the workout, in Solid (migration-plan.md, A4; the React card stays beside it
// for the React workout screen): what the group is ("EMOM · every 1:00, 10 times"), how it stands
// (ready, running, done with its score), and the one button that opens the full-screen player.
// The words are circuit-card-model.ts, shared with the React card.
import { createMemo, Show } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { styles } from './CircuitCard.styles.ts'
import { useStore } from '../store/useStore.ts'
import { useCircuit } from '../store/useCircuit.ts'
import { circuitCardView } from './circuit-card-model.ts'
import Icon from './Icon.solid.tsx'
import Button from './Button.solid.tsx'

export default function CircuitCard(props: { unit: readonly number[] }) {
  const A = useStore.select((s) => s.S.active)
  const run = useCircuit.select((s) => s.run)
  const card = createMemo(() => circuitCardView(A(), run(), props.unit))
  return (
    <Show when={card()}>
      {(c) => (
        <div class="cc" data-circuit-card>
          <Icon name="stopwatch" style={{ 'font-size': '22px', color: 'var(--acc-ink)', flex: 'none' }} />
          <div {...sx('cc-m', styles.ccM)}>
            <span {...sx('cc-t', styles.ccT)}>{c().line}</span>
            <span {...sx('cc-s', styles.ccS)}>{c().sub}</span>
          </div>
          <Button
            size="sm"
            variant={c().variant}
            icon={c().icon}
            onClick={() => useCircuit.getState().openAt(c().first)}
          >
            {c().action}
          </Button>
        </div>
      )}
    </Show>
  )
}
