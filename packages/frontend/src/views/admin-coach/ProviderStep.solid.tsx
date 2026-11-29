/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import { RUNTIME_IDS, TESTING_IDS } from './coach-text.ts'
import type { CoachAdmin, CoachProvider, Patch, StepSlot, TestResult } from './types.ts'
import Step from './Step.solid.tsx'

interface ProviderStepProps extends StepSlot {
  done: boolean
  d: CoachAdmin
  meta: CoachProvider
  busy: boolean
  patch: Patch
  setTestResult: (result: TestResult | null) => void
}
// Step 1: who answers, the providers grouped by what they need.
export default function ProviderStep(props: ProviderStepProps) {
  // Chips, grouped.
  const groups = createMemo(() => [
    {
      title: 'Paste an API key',
      hint: 'Plain HTTPS to the provider. Works on the default api image, nothing extra to install.',
      items: props.d.providers.filter((p) => p.http),
    },
    {
      title: 'Runs a local AI runtime',
      hint: 'Needs the bigger api image built with --target coach.',
      items: props.d.providers.filter((p) => !!p.id && RUNTIME_IDS.includes(p.id)),
    },
    {
      title: 'Sign in with your plan (preview)',
      hint: 'Your ChatGPT Plus or Pro plan pays for the Coach. Switched on with COACH_CHATGPT_PLAN=on; for your own instance (OpenAI asks hosted apps to apply first).',
      items: props.d.providers.filter((p) => p.signIn === 'chatgpt'),
    },
    {
      title: 'Testing',
      hint: 'A built-in fake that answers instantly, so the whole loop can be tried without an account.',
      items: props.d.providers.filter((p) => !!p.id && TESTING_IDS.includes(p.id)),
    },
  ])
  return (
    <Step
      n={props.n}
      title="Provider"
      hint={props.meta.label || 'Which AI answers the Coach'}
      done={props.done}
      open={props.open}
      stepKey={props.stepKey}
    >
      <div {...sx(null, adm.hint)}>
        Pick who answers. A key or token you save stays with its provider, so you can switch back and forth without
        pasting it again.
      </div>
      <For each={groups()} keyed={(g) => g.title}>
        {(g) => (
          <Show when={!!g().items.length}>
            <div {...sx(null, adm.group)}>
              <div {...sx(null, adm.groupTitle)}>{g().title}</div>
              <div {...sx(null, adm.chips)}>
                <For each={g().items} keyed={(p) => p.id}>
                  {(p) => (
                    <button
                      {...sx(
                        ['chip', p().id === props.d.provider && 'on'],
                        adm.chip,
                        p().id === props.d.provider && adm.chipOn,
                      )}
                      disabled={props.busy}
                      onClick={() => {
                        props.setTestResult(null)
                        void props.patch({ provider: p().id })
                      }}
                    >
                      {p().label}
                      <Show when={p().connected}>
                        <span {...sx(null, adm.chipKey, p().id === props.d.provider && adm.chipKeyOn)}>key saved</span>
                      </Show>
                    </button>
                  )}
                </For>
              </div>
              <div {...sx(null, adm.hint)} style={{ margin: '6px 0 0' }}>
                {g().hint}
              </div>
            </div>
          </Show>
        )}
      </For>
    </Step>
  )
}
