import { Button, TextField } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { CoachAdmin, CoachProvider, Patch, StepSlot } from './types.ts'
import Step from './Step.tsx'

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
export default function ModelStep({
  n,
  open,
  stepKey,
  done,
  d,
  meta,
  models,
  chosenModel,
  needsEndpoint,
  lists,
  busy,
  patch,
  loadModels,
}: ModelStepProps) {
  return (
    <Step
      n={n}
      title="Model"
      hint={d.model || (meta.defaultModel ? 'default: ' + meta.defaultModel : 'not chosen yet')}
      done={done}
      open={open}
      stepKey={stepKey}
    >
      <div {...sx(null, adm.hint)}>
        {meta.http
          ? 'Which model the provider should use. "List models" asks the provider for its current list, so nothing here goes stale.'
          : "Optional. Leave it empty to use the runtime's own default."}
      </div>
      <div {...sx(null, adm.field)}>
        <label {...sx(null, adm.fieldLabel)}>Model</label>
        {models && models.length ? (
          <select
            {...sx('adm-select', adm.select)}
            value={chosenModel}
            disabled={busy}
            onChange={(e) => patch({ model: e.target.value })}
          >
            <option value="">{meta.defaultModel ? `Default (${meta.defaultModel})` : 'Pick a model…'}</option>
            {chosenModel && !models.includes(chosenModel) && (
              <option value={chosenModel}>{chosenModel} (not in the list)</option>
            )}
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        ) : (
          <TextField
            {...sx(null, adm.input)}
            key={d.provider}
            defaultValue={chosenModel}
            placeholder={
              meta.defaultModel
                ? `Default: ${meta.defaultModel}`
                : needsEndpoint
                  ? 'e.g. qwen2.5:3b, or press "List models"'
                  : '(runtime default)'
            }
            onBlur={(e) => e.target.value !== chosenModel && patch({ model: e.target.value })}
          />
        )}
      </div>
      {lists && (
        <div {...sx(null, adm.actions)}>
          <Button
            {...sx(null, adm.actionBtn)}
            size="sm"
            variant="tinted"
            icon="reset"
            disabled={busy}
            onClick={loadModels}
          >
            {models ? 'Refresh list' : 'List models'}
          </Button>
          {models && models.length ? (
            <span className="dim small" style={{ alignSelf: 'center' }}>
              {models.length} served by the provider
            </span>
          ) : null}
        </div>
      )}
    </Step>
  )
}
