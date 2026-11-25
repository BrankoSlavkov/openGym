import { useState } from 'react'
import { Button } from '../../ui.tsx'
import { parseWeightList } from '../../../lib/dumbbells.ts'
import type { WeightUnit } from '../../../lib/domain-types.ts'
import { toast } from '../shared/store.ts'

// Several weights in one go (#926): typed one per line, or pasted from a list or a sheet, comma
// or space separated (lib/dumbbells.ts parseWeightList). Folded away behind one button until
// wanted, so the single field stays the simple way in.
const decimalComma = () => {
  try {
    return new Intl.NumberFormat('en-GB').format(1.5).includes(',')
  } catch {
    return false
  }
}
export function WeightListPaste({ unit, onAdd }: { unit: WeightUnit; onAdd: (ws: number[]) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  if (!open)
    return (
      <Button variant="ghost" icon="list" onClick={() => setOpen(true)} style={{ marginBottom: 8 }}>
        Add several at once
      </Button>
    )
  const add = () => {
    const ws = parseWeightList(text, decimalComma())
    if (!ws.length) {
      toast('Enter a valid weight')
      return
    }
    onAdd(ws)
    setText('')
    setOpen(false)
    toast('Added to the list')
  }
  return (
    <div style={{ marginBottom: 8 }}>
      <textarea
        className="input"
        rows={4}
        autoFocus
        inputMode="decimal"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={`Weights (${unit})`}
        placeholder="One per line, or like this: 5, 11.3, 18.1"
        style={{ marginBottom: 8 }}
      />
      <div className="row" style={{ gap: 8 }}>
        <Button
          variant="ghost"
          className="dim"
          onClick={() => {
            setOpen(false)
            setText('')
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
