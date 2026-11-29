/** @jsxImportSource @solidjs/web */
import { For } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { Button, TextArea, TextField } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import { headersToText, parseHeadersText } from './coach-text.ts'
import type { CoachAdmin, FoundServer, Patch, StepSlot } from './types.ts'
import Step from './Step.solid.tsx'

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
export default function EndpointStep(props: EndpointStepProps) {
  const toast = useUI.getState().toast
  return (
    <Step
      n={props.n}
      title="Endpoint"
      hint={props.d.baseUrl || 'Where the model runs'}
      done={props.done}
      open={props.open}
      stepKey={props.stepKey}
    >
      <div {...sx(null, adm.hint)}>
        The address of any server that speaks OpenAI's chat API: <b>Ollama</b>, <b>LM Studio</b>, <b>vLLM</b>,{' '}
        <b>OpenRouter</b>, or a gateway of your own. The base as your provider documents it, with or without its version
        (<code {...sx(null, adm.code)}>/v1</code>, <code {...sx(null, adm.code)}>/v4</code>), and no key in the URL.
      </div>
      <div {...sx(null, adm.field)}>
        <label {...sx(null, adm.fieldLabel)}>Base URL</label>
        <For each={[props.d.baseUrl || '']}>
          {() => (
            <TextField
              {...sx(null, adm.input)}

              defaultValue={props.d.baseUrl || ''}
              placeholder="http://ollama:11434  or  https://openrouter.ai/api"
              inputmode="url"
              autocapitalize="none"
              autocorrect="off"
              onBlur={(e) =>
                e.currentTarget.value !== (props.d.baseUrl || '') && props.patch({ baseUrl: e.currentTarget.value })
              }
            />
          )}
        </For>
      </div>
      <div {...sx(null, adm.actions)}>
        <Button
          {...sx(null, adm.actionBtn)}
          size="sm"
          variant="tinted"
          icon="magnifier"
          disabled={props.busy}
          onClick={props.discover}
        >
          Find Ollama or LM Studio
        </Button>
      </div>
      {props.found &&
        (props.found.length ? (
          <For each={props.found} keyed={(server) => server.base}>
            {(f) => (
              <div {...sx(null, adm.kv)}>
                <span {...sx(null, adm.key)}>
                  {f().kind} · {f().models.length} models
                </span>
                <span {...sx(null, adm.value)}>
                  <Button
                    size="sm"
                    disabled={props.busy}
                    onClick={() =>
                      props.patch({
                        baseUrl: f().base,
                        ...(f().models[0] && !props.chosenModel ? { model: f().models[0] } : {}),
                      })
                    }
                  >
                    Use {f().base}
                  </Button>
                </span>
              </div>
            )}
          </For>
        ) : (
          <div {...sx(null, adm.hint)}>
            Nothing answered on the usual ports next to the server. Type the address instead.
          </div>
        ))}
      <div {...sx(null, adm.hint)} style={{ margin: '0' }}>
        The host is written to the job log, so you can always see where requests went.
      </div>
      <div {...sx(null, adm.field)}>
        <label {...sx(null, adm.fieldLabel)}>Extra headers (optional)</label>
        <For each={[headersToText(props.d.headers)]}>
          {() => (
            <TextArea
              {...sx(null, adm.input)}

              defaultValue={headersToText(props.d.headers)}
              placeholder={'x-opencode-session: 550e8400-…'}
              autocapitalize="none"
              autocorrect="off"
              rows={2}
              onBlur={(e) => {
                const cur = headersToText(props.d.headers)
                if (e.currentTarget.value === cur) return
                const p = parseHeadersText(e.currentTarget.value)
                if (p.error) {
                  toast(p.error)
                  e.currentTarget.value = cur
                  return
                }
                void props.patch({ headers: p.headers })
              }}
            />
          )}
        </For>
      </div>
      <div {...sx(null, adm.hint)} style={{ margin: '0' }}>
        One <code {...sx(null, adm.code)}>Name: value</code> per line, sent with every request to this endpoint. For
        gateways that demand routing headers. Never <code {...sx(null, adm.code)}>Authorization</code> or{' '}
        <code {...sx(null, adm.code)}>Content-Type</code> — those are refused.
      </div>
    </Step>
  )
}
