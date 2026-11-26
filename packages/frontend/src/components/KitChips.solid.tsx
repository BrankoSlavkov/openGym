/** @jsxImportSource @solidjs/web */
// Your own kit (lib/equipment.ts, #323), in Solid (migration-plan.md B6; was KitChips.tsx): chips for
// every piece in use, ticked when this profile has it or this exercise needs it, and a field to name
// a new one. Used by the equipment profile sheet and the custom exercise form.
import { createMemo, createSignal, For, Show, type Element as SolidElement } from 'solid-js'
import { cleanKit, cleanKitName, KIT_MAX, KIT_NAME_MAX } from '../lib/equipment.ts'
import { sx } from '../solid/sx.ts'
import { styles } from './KitChips.styles.ts'
import Icon from './Icon.solid.tsx'

export default function KitChips(props: {
  value: string[]
  onChange: (value: string[]) => void
  known?: string[]
  label?: SolidElement
}) {
  const [draft, setDraft] = createSignal('')
  const on = createMemo(() => new Set(props.value.map((v) => v.toLowerCase())))
  const all = createMemo(() => cleanKit([...(props.known || []), ...props.value]))
  const flip = (n: string) =>
    props.onChange(
      on().has(n.toLowerCase())
        ? props.value.filter((v) => v.toLowerCase() !== n.toLowerCase())
        : cleanKit([...props.value, n]),
    )
  const add = () => {
    const n = cleanKitName(draft())
    if (!n) return
    props.onChange(cleanKit([...props.value, n]))
    setDraft('')
  }
  return (
    <div class="kit" data-kit>
      <Show when={props.label}>
        <div class="small dim" style={{ 'margin-bottom': '6px' }}>
          {props.label}
        </div>
      </Show>
      <Show when={all().length > 0}>
        <div class="chips" style={{ 'margin-bottom': '8px' }}>
          <For each={all()}>
            {(n) => (
              <button
                type="button"
                class={['chip nocap', { on: on().has(n.toLowerCase()) }]}
                aria-pressed={on().has(n.toLowerCase()) ? 'true' : 'false'}
                onClick={() => flip(n)}
              >
                {n}
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.value.length < KIT_MAX}>
        <form
          {...sx('kit-add', styles.kitAdd)}
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <input
            class="input"
            value={draft()}
            maxlength={KIT_NAME_MAX}
            placeholder="Name your own, like “Sandbag”"
            aria-label="Add your own kit"
            onInput={(e) => setDraft(e.currentTarget.value)}
            enterkeyhint="done"
          />
          <button type="submit" class="iconbtn" aria-label="Add your own kit" disabled={!cleanKitName(draft())}>
            <Icon name="plus" />
          </button>
        </form>
      </Show>
    </div>
  )
}
