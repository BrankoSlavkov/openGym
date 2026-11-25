import type { Dispatch, SetStateAction } from 'react'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import { RUNTIME_IDS, TESTING_IDS } from './coach-text.ts'
import type { CoachAdmin, CoachProvider, Patch, StepSlot, TestResult } from './types.ts'
import Step from './Step.tsx'

interface ProviderStepProps extends StepSlot {
  done: boolean
  d: CoachAdmin
  meta: CoachProvider
  busy: boolean
  patch: Patch
  setTestResult: Dispatch<SetStateAction<TestResult | null>>
}
// Step 1: who answers, the providers grouped by what they need.
export default function ProviderStep({
  n,
  open,
  stepKey,
  done,
  d,
  meta,
  busy,
  patch,
  setTestResult,
}: ProviderStepProps) {
  // Chips, grouped.
  const groups = [
    {
      title: 'Paste an API key',
      hint: 'Plain HTTPS to the provider. Works on the default api image, nothing extra to install.',
      items: d.providers.filter((p) => p.http),
    },
    {
      title: 'Runs a local AI runtime',
      hint: 'Needs the bigger api image built with --target coach.',
      items: d.providers.filter((p) => !!p.id && RUNTIME_IDS.includes(p.id)),
    },
    {
      title: 'Sign in with your plan (preview)',
      hint: 'Your ChatGPT Plus or Pro plan pays for the Coach. Switched on with COACH_CHATGPT_PLAN=on; for your own instance (OpenAI asks hosted apps to apply first).',
      items: d.providers.filter((p) => p.signIn === 'chatgpt'),
    },
    {
      title: 'Testing',
      hint: 'A built-in fake that answers instantly, so the whole loop can be tried without an account.',
      items: d.providers.filter((p) => !!p.id && TESTING_IDS.includes(p.id)),
    },
  ]
  return (
    <Step
      n={n}
      title="Provider"
      hint={meta.label || 'Which AI answers the Coach'}
      done={done}
      open={open}
      stepKey={stepKey}
    >
      <div {...sx(null, adm.hint)}>
        Pick who answers. A key or token you save stays with its provider, so you can switch back and forth without
        pasting it again.
      </div>
      {groups.map(
        (g) =>
          !!g.items.length && (
            <div key={g.title} {...sx(null, adm.group)}>
              <div {...sx(null, adm.groupTitle)}>{g.title}</div>
              <div {...sx(null, adm.chips)}>
                {g.items.map((p) => (
                  <button
                    key={p.id}
                    {...sx(['chip', p.id === d.provider && 'on'], adm.chip, p.id === d.provider && adm.chipOn)}
                    disabled={busy}
                    onClick={() => {
                      setTestResult(null)
                      void patch({ provider: p.id })
                    }}
                  >
                    {p.label}
                    {p.connected && (
                      <span {...sx(null, adm.chipKey, p.id === d.provider && adm.chipKeyOn)}>key saved</span>
                    )}
                  </button>
                ))}
              </div>
              <div {...sx(null, adm.hint)} style={{ margin: '6px 0 0' }}>
                {g.hint}
              </div>
            </div>
          ),
      )}
    </Step>
  )
}
