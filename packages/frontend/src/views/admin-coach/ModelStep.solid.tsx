/** @jsxImportSource @solidjs/web */
import { Show, For } from 'solid-js'
import { Button, TextField } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { CoachAdmin, CoachProvider, Patch, StepSlot } from './types.ts'
import Step from './Step.solid.tsx'

interface ModelStepProps extends StepSlot {
  done: boolean
  d: CoachAdmin
  meta: CoachProvider
  models: string[] | null
  chosenModel: string
  needsEndpoint: boolean
  lists: boolean
  busy: boolean
  patch: Patch
  loadModels: () => Promise<void>
}
// The model step: a list from the provider when it serves one, a free-text box otherwise.
export default function ModelStep(props: ModelStepProps) {
  return (
    <Step
      n={props.n}
      title="Model"
      hint={props.d.model || (props.meta.defaultModel ? 'default: ' + props.meta.defaultModel : 'not chosen yet')}
      done={props.done}
      open={props.open}
      stepKey={props.stepKey}
    >
      <div {...sx(null, adm.hint)}>
        {props.meta.http
          ? 'Which model the provider should use. "List models" asks the provider for its current list, so nothing here goes stale.'
          : "Optional. Leave it empty to use the runtime's own default."}
      </div>
      <div {...sx(null, adm.field)}>
        <label {...sx(null, adm.fieldLabel)}>Model</label>
        {props.models && props.models.length ? (
          <select
            {...sx('adm-select', adm.select)}
            value={props.chosenModel}
            disabled={props.busy}
            onChange={(e) => props.patch({ model: e.currentTarget.value })}
          >
            <option value="">
              {props.meta.defaultModel ? `Default (${props.meta.defaultModel})` : 'Pick a model…'}
            </option>
            <Show when={props.chosenModel && !props.models.includes(props.chosenModel)}>
              <option value={props.chosenModel}>{props.chosenModel} (not in the list)</option>
            </Show>
            <For each={props.models}>{(m) => <option value={m}>{m}</option>}</For>
          </select>
        ) : (
          <For each={[props.d.provider]}>
            {() => (
              <TextField
                {...sx(null, adm.input)}

                defaultValue={props.chosenModel}
                placeholder={
                  props.meta.defaultModel
                    ? `Default: ${props.meta.defaultModel}`
                    : props.needsEndpoint
                      ? 'e.g. qwen2.5:3b, or press "List models"'
                      : '(runtime default)'
                }
                onBlur={(e) =>
                  e.currentTarget.value !== props.chosenModel && props.patch({ model: e.currentTarget.value })
                }
              />
            )}
          </For>
        )}
      </div>
      <Show when={props.lists}>
        <div {...sx(null, adm.actions)}>
          <Button
            {...sx(null, adm.actionBtn)}
            size="sm"
            variant="tinted"
            icon="reset"
            disabled={props.busy}
            onClick={props.loadModels}
          >
            {props.models ? 'Refresh list' : 'List models'}
          </Button>
          {props.models && props.models.length ? (
            <span class="dim small" style={{ 'align-self': 'center' }}>
              {props.models.length} served by the provider
            </span>
          ) : null}
        </div>
      </Show>
    </Step>
  )
}
