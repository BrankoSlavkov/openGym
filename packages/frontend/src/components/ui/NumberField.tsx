/** @jsxImportSource @solidjs/web */
// Numeric input (Solid; the React one is in ui.tsx). A text field with a decimal keypad rather than
// type="number": that one reports "" for a comma in half the browsers and locales, and iOS decimal
// keypads in many regions only offer a comma. Typing "," or "." both work, and the field shows the
// separator the text beside it uses (lib/number-input.ts). onChange gets a plain number.
//
// It keeps a draft while focused so partial input like "33," survives. `nullable`: "nothing
// entered" and 0 differ (RIR), so an emptied field hands on null. `fit` sizes the field to its digits.
import { createMemo, createSignal, omit, onSettled } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { cleanNum } from '../../lib/format.ts'
import { localiseNumber } from '../../lib/number-input.ts'
import { callHandler } from '../../solid/handler.ts'
import { isBulkInput, numWidthCh, readNumberInput } from '../ui-core.ts'

type Base = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'step' | 'class' | 'style'> & {
  value?: number | string | null
  decimal?: boolean
  fit?: boolean
  step?: number
  class?: string
}
export type NumberFieldProps = Base &
  (
    | { nullable?: false; onChange: (value: number) => void }
    | { nullable: true; onChange: (value: number | null) => void }
  )

export default function NumberField(props: NumberFieldProps) {
  const rest = omit(
    props,
    'value',
    'onChange',
    'decimal',
    'nullable',
    'fit',
    'step',
    'class',
    'onFocus',
    'onBlur',
    'onMouseUp',
    'onPaste',
    'onKeyDown',
    'onInput',
    'ref',
  )
  // The draft and the number it handed on: shown while the owner's value is still that number.
  const [draft, setDraft] = createSignal<{ text: string; sent: number | null } | null>(null)
  // Focus selects the number so typing replaces it. In WebKit the release of the tap that focused
  // the field moves the caret and drops that selection (65 typed over 62.5 read 6265.5), so the
  // first mouseup after focus keeps its default off.
  let justFocused = false
  // A paste, dictation or autofill arrives whole and may carry thousands separators ("1.234,5").
  let pasted = false
  let el: HTMLInputElement | undefined

  const fromValue = () => {
    const v = props.value
    return typeof v === 'number' ? String(cleanNum(v, props.step)) : (v ?? '')
  }
  // null and undefined are the same "empty" here.
  const shown = createMemo(() => {
    const d = draft()
    return localiseNumber(d && d.sent === (props.value ?? null) ? d.text : fromValue())
  })

  // The browser's own beforeinput says when a whole number came in at once, over a selection too.
  onSettled(() => {
    const field = el
    if (!field) return
    const before = (e: InputEvent) => {
      if (isBulkInput(e)) pasted = true
    }
    field.addEventListener('beforeinput', before)
    return () => field.removeEventListener('beforeinput', before)
  })

  const commit = (e: InputEvent & { currentTarget: HTMLInputElement; target: HTMLInputElement }) => {
    const field = e.currentTarget
    const raw = field.value
    const kind = e.inputType || ''
    const bulk = pasted || kind === 'insertFromPaste' || kind === 'insertFromDrop' || raw.length - shown().length > 1
    pasted = false
    const { draft: text, value } = readNumberInput(raw, {
      bulk,
      decimal: props.decimal ?? true,
      nullable: !!props.nullable,
    })
    // Rewritten on screen ("." shown as ","): put it there now, the caret where it was.
    const next = localiseNumber(text)
    if (next !== raw) {
      const at = field.selectionStart
      field.value = next
      if (next.length === raw.length && typeof at === 'number') {
        try {
          field.setSelectionRange(at, at)
        } catch {
          /* not selectable */
        }
      }
    }
    setDraft({ text, sent: value })
    if (value === null) {
      if (props.nullable) props.onChange(null)
    } else props.onChange(value)
    callHandler(props.onInput, e)
  }

  return (
    <input
      {...rest}
      ref={(n) => {
        el = n
        callHandler(props.ref as ((n: HTMLInputElement) => void) | undefined, n)
      }}
      type="text"
      inputmode={props.decimal === false ? 'numeric' : 'decimal'}
      class={'num ' + (props.class ?? '')}
      value={shown()}
      style={props.fit ? { width: numWidthCh(shown()) + 'ch' } : undefined}
      onFocus={(e) => {
        justFocused = true
        e.currentTarget.select()
        callHandler(props.onFocus, e)
      }}
      onMouseUp={(e) => {
        if (justFocused) {
          justFocused = false
          e.preventDefault()
        }
        callHandler(props.onMouseUp, e)
      }}
      onPaste={(e) => {
        pasted = true
        callHandler(props.onPaste, e)
      }}
      // A paste that changed nothing fires no input, so its mark would wait for the next keystroke
      // and read that one as a paste. A key press clears it; a real paste's key comes before it.
      onKeyDown={(e) => {
        pasted = false
        callHandler(props.onKeyDown, e)
      }}
      onInput={commit}
      onBlur={(e) => {
        setDraft(null)
        justFocused = false
        pasted = false
        callHandler(props.onBlur, e)
      }}
    />
  )
}
