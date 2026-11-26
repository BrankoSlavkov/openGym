/** @jsxImportSource @solidjs/web */
// Several weights in one go (#926), in Solid (migration-plan.md, B3): typed one per line, or pasted
// from a list or a sheet, comma or space separated (lib/dumbbells.ts parseWeightList). Folded away
// behind one button until wanted, so the single field stays the simple way in. The React one
// (WeightListPaste.tsx) stays for ExConfigSheet; the steps are in weight-list-core.ts.
import { createSignal, onSettled, Show } from 'solid-js'
import type { WeightUnit } from '../../../lib/domain-types.ts'
import Button from '../../Button.solid.tsx'
import { toast } from '../shared/store.ts'
import { pastedWeights } from './weight-list-core.ts'

function PasteForm(props: { unit: WeightUnit; onAdd: (ws: number[]) => void; onClose: () => void }) {
  const [text, setText] = createSignal('')
  let area: HTMLTextAreaElement | undefined
  onSettled(() => area?.focus())
  const add = () => {
    const ws = pastedWeights(text())
    if (!ws) return
    props.onAdd(ws)
    setText('')
    props.onClose()
    toast('Added to the list')
  }
  return (
    <div style={{ 'margin-bottom': '8px' }}>
      <textarea
        ref={(el) => (area = el)}
        class="input"
        rows={4}
        autofocus
        inputmode="decimal"
        value={text()}
        onInput={(e) => setText(e.currentTarget.value)}
        aria-label={`Weights (${props.unit})`}
        placeholder="One per line, or like this: 5, 11.3, 18.1"
        style={{ 'margin-bottom': '8px' }}
      />
      <div class="row" style={{ gap: '8px' }}>
        <Button
          variant="ghost"
          class="dim"
          onClick={() => {
            setText('')
            props.onClose()
          }}
        >
          Cancel
        </Button>
        <Button variant="primary" icon="plus" onClick={add}>
          Add all
        </Button>
      </div>
    </div>
  )
}

export default function WeightListPaste(props: { unit: WeightUnit; onAdd: (ws: number[]) => void }) {
  const [open, setOpen] = createSignal(false)
  return (
    <Show
      when={open()}
      fallback={
        <Button variant="ghost" icon="list" onClick={() => setOpen(true)} style={{ 'margin-bottom': '8px' }}>
          Add several at once
        </Button>
      }
    >
      <PasteForm unit={props.unit} onAdd={(ws) => props.onAdd(ws)} onClose={() => setOpen(false)} />
    </Show>
  )
}
