import { useUI } from '../../store/useUI.ts'
import { Button, TextArea, TextField } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import { headersToText, parseHeadersText } from './coach-text.ts'
import type { CoachAdmin, FoundServer, Patch, StepSlot } from './types.ts'
import Step from './Step.tsx'

interface EndpointStepProps extends StepSlot {
  done: boolean
  d: CoachAdmin
  busy: boolean
  patch: Patch
  discover: () => Promise<void>
  found: FoundServer[] | null
  chosenModel: string
}
// The endpoint step, for OpenAI-compatible providers only: the base URL and any extra headers.
export default function EndpointStep({
  n,
  open,
  stepKey,
  done,
  d,
  busy,
  patch,
  discover,
  found,
  chosenModel,
}: EndpointStepProps) {
  const toast = useUI((s) => s.toast)
  return (
    <Step n={n} title="Endpoint" hint={d.baseUrl || 'Where the model runs'} done={done} open={open} stepKey={stepKey}>
      <div {...sx(null, adm.hint)}>
        The address of any server that speaks OpenAI's chat API: <b>Ollama</b>, <b>LM Studio</b>, <b>vLLM</b>,{' '}
        <b>OpenRouter</b>, or a gateway of your own. The base as your provider documents it, with or without its version
        (<code {...sx(null, adm.code)}>/v1</code>, <code {...sx(null, adm.code)}>/v4</code>), and no key in the URL.
      </div>
      <div {...sx(null, adm.field)}>
        <label {...sx(null, adm.fieldLabel)}>Base URL</label>
        <TextField
          {...sx(null, adm.input)}
          key={d.baseUrl || ''}
          defaultValue={d.baseUrl || ''}
          placeholder="http://ollama:11434  or  https://openrouter.ai/api"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          onBlur={(e) => e.target.value !== (d.baseUrl || '') && patch({ baseUrl: e.target.value })}
        />
      </div>
      <div {...sx(null, adm.actions)}>
        <Button
          {...sx(null, adm.actionBtn)}
          size="sm"
          variant="tinted"
          icon="magnifier"
          disabled={busy}
          onClick={discover}
        >
          Find Ollama or LM Studio
        </Button>
      </div>
      {found &&
        (found.length ? (
          found.map((f) => (
            <div key={f.base} {...sx(null, adm.kv)}>
              <span {...sx(null, adm.key)}>
                {f.kind} · {f.models.length} models
              </span>
              <span {...sx(null, adm.value)}>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    patch({ baseUrl: f.base, ...(f.models[0] && !chosenModel ? { model: f.models[0] } : {}) })
                  }
                >
                  Use {f.base}
                </Button>
              </span>
            </div>
          ))
        ) : (
          <div {...sx(null, adm.hint)}>
            Nothing answered on the usual ports next to the server. Type the address instead.
          </div>
        ))}
      <div {...sx(null, adm.hint)} style={{ margin: 0 }}>
        The host is written to the job log, so you can always see where requests went.
      </div>
      <div {...sx(null, adm.field)}>
        <label {...sx(null, adm.fieldLabel)}>Extra headers (optional)</label>
        <TextArea
          {...sx(null, adm.input)}
          key={headersToText(d.headers)}
          defaultValue={headersToText(d.headers)}
          placeholder={'x-opencode-session: 550e8400-…'}
          autoCapitalize="none"
          autoCorrect="off"
          rows={2}
          onBlur={(e) => {
            const cur = headersToText(d.headers)
            if (e.target.value === cur) return
            const p = parseHeadersText(e.target.value)
            if (p.error) {
              toast(p.error)
              e.target.value = cur
              return
            }
            void patch({ headers: p.headers })
          }}
        />
      </div>
      <div {...sx(null, adm.hint)} style={{ margin: 0 }}>
        One <code {...sx(null, adm.code)}>Name: value</code> per line, sent with every request to this endpoint. For
        gateways that demand routing headers. Never <code {...sx(null, adm.code)}>Authorization</code> or{' '}
        <code {...sx(null, adm.code)}>Content-Type</code> — those are refused.
      </div>
    </Step>
  )
}
