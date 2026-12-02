/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, For, Show } from 'solid-js'
import type { Exercise } from '../lib/domain-types.ts'
import { exerciseAliases, normalizeAliases, shownNameOf } from '../lib/exercise-aliases.ts'
import { exerciseOwnName, exerciseOwnNameClass } from '../lib/exercise-name.ts'
import { isCustomEx } from '../lib/exercises.ts'
import { useStore } from '../store/useStore.ts'
import { ExerciseAliasesField, ExerciseAliasesLink } from './ExerciseAliasesField.solid.tsx'
import Button from './Button.solid.tsx'

export default function ExerciseAliasesEditor(props: { ex: Exercise }) {
  const custom = useStore.select((s) => s.S.customEx)
  const aliasMap = useStore.select((s) => s.S.exAliases)
  const shownNames = useStore.select((s) => s.S.exShownName)
  const update = useStore.getState().update
  const current = createMemo(() =>
    isCustomEx(props.ex) ? custom()?.find((c) => c.id === props.ex.id) || props.ex : props.ex,
  )
  const saved = createMemo(() => exerciseAliases(current(), aliasMap()))
  const picked = createMemo(() => shownNameOf(current(), shownNames(), aliasMap()))
  const [open, setOpen] = createSignal(false)
  const [value, setValue] = createSignal('')
  const aliases = createMemo(() => normalizeAliases(value()))
  const save = () => {
    update((s) => {
      const { ex } = props
      if (isCustomEx(ex)) {
        const c = s.customEx?.find((c) => c.id === ex.id)
        if (c) c.aliases = aliases()
      } else s.exAliases = { ...s.exAliases, [ex.id]: aliases() }
    })
    setOpen(false)
  }
  return (
    <Show
      when={open()}
      fallback={
        <>
          <ExerciseAliasesLink
            names={saved()}
            onOpen={() => {
              setValue(saved().join(', '))
              setOpen(true)
            }}
          />
          <Show when={saved().length > 0}>
            <ShownAs
              ex={current()}
              names={saved()}
              picked={picked()}
              onPick={(name) =>
                update((s) => {
                  s.exShownName = { ...(s.exShownName || {}), [props.ex.id]: name || null }
                })
              }
            />
          </Show>
        </>
      }
    >
      <ExerciseAliasesField value={value()} onChange={setValue} autoFocus />
      <Button
        onClick={save}
        disabled={JSON.stringify(aliases()) === JSON.stringify(saved())}
        style={{ 'margin-top': '8px' }}
      >
        Save names
      </Button>
    </Show>
  )
}

function ShownAs(props: {
  ex: Exercise
  names: readonly string[]
  picked: string | null
  onPick: (name: string | null) => void
}) {
  const names = () => [null, ...props.names]
  return (
    <div class="exshown" role="group" aria-label="Shown as" style={{ 'margin-top': '8px' }}>
      <div class="small dim" style={{ 'margin-bottom': '6px' }}>
        Shown as
      </div>
      <div class="chips" style={{ 'flex-wrap': 'wrap', overflow: 'visible', 'touch-action': 'auto' }}>
        <For each={names()}>
          {(name) => {
            const on = () => (props.picked || null) === name
            return (
              <button
                type="button"
                class={['chip nocap', on() && 'on']}
                aria-pressed={on() ? 'true' : 'false'}
                onClick={() => props.onPick(name)}
              >
                <span class={name === null ? exerciseOwnNameClass(props.ex) : ''}>
                  {name ?? exerciseOwnName(props.ex)}
                </span>
              </button>
            )
          }}
        </For>
      </div>
    </div>
  )
}
