/** @jsxImportSource @solidjs/web */
// Other names an exercise is found by (#624), the Solid side of ExerciseAliasesField and
// ExerciseAliasesLink in ExerciseAliases.tsx (migration-plan.md B6), for the custom exercise form.
// A power feature, so it stays one quiet line until someone asks for it.
import { createUniqueId, onSettled } from 'solid-js'
import Icon from './Icon.solid.tsx'

export function ExerciseAliasesField(props: { value: string; onChange: (value: string) => void; autoFocus?: boolean }) {
  const id = createUniqueId()
  let input: HTMLInputElement | undefined
  onSettled(() => {
    if (props.autoFocus) input?.focus()
  })
  return (
    <div style={{ 'margin-top': '12px' }}>
      <label class="small muted" for={id}>
        Other names
      </label>
      <input
        ref={(n) => (input = n)}
        id={id}
        class="input"
        value={props.value}
        onInput={(e) => props.onChange(e.currentTarget.value)}
        maxlength={1640}
        aria-describedby={id + '-help'}
      />
      <div id={id + '-help'} class="small dim">
        The search finds it by these too. Separate them with commas.
      </div>
    </div>
  )
}

/** The closed state of the field: what it is called besides its name, or the offer to add one. */
export function ExerciseAliasesLink(props: { names: readonly string[]; onOpen: () => void }) {
  return (
    <button type="button" class="small dim exfix-link exalias-link" onClick={() => props.onOpen()}>
      <Icon name={props.names.length ? 'pencil' : 'plus'} />{' '}
      {props.names.length ? `Also called ${props.names.join(', ')}` : 'Add another name'}
    </button>
  )
}
