/** @jsxImportSource @solidjs/web */
// The superset line of the Solid Focus card: who is in it, the round, Unpair, and the chevrons
// that look through its sets in the order they are done.
import { createMemo } from 'solid-js'
import Button from '../../components/Button.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../FocusView.styles.ts'
import type { Focus } from './create-focus.solid.ts'
import { sequenceIndex, supersetSequence } from './focus-sets.ts'
import { supersetNames } from './focus-text.ts'

export default function SupersetBar(props: { f: Focus }) {
  const f = props.f
  const names = createMemo(() => supersetNames(f.entries(), f.props.unit))
  const sequence = createMemo(() => supersetSequence(f.entries(), f.props.unit))
  const here = createMemo(() => sequenceIndex(sequence(), f.props.entryIdx, f.setIdx()))
  const step = (icon: string, label: string, off: () => boolean, by: 1 | -1) => (
    <button
      {...sx(null, x.supersetNavBtn)}
      aria-label={label}
      disabled={off()}
      onClick={() => f.act().selectSequence(here() + by)}
    >
      <Icon name={icon} />
    </button>
  )
  return (
    <div {...sx('focus-superset-inline', x.supersetInline)}>
      <Icon name="reset" class={sx(null, x.supersetIcon).class} />
      <strong {...sx(null, x.supersetName)}>Superset: {names()}</strong>
      <span {...sx(null, x.supersetRound)}>
        {`Round ${f.setIdx() + 1}`} ·{' '}
        {`Exercise ${f.props.unit.indexOf(f.props.entryIdx) + 1} of ${f.props.unit.length}`}
      </span>
      <Button
        class={sx(null, x.supersetBtn).class}
        size="xs"
        variant="ghost"
        icon="link"
        aria-label="Unpair"
        onClick={() => f.props.onUnpair()}
      >
        Unpair
      </Button>
      <div {...sx(null, x.supersetNav)}>
        {step('chevronLeft', 'Previous superset set', () => here() <= 0, -1)}
        {step('chevronRight', 'Next superset set', () => here() < 0 || here() >= sequence().length - 1, 1)}
      </div>
    </div>
  )
}
