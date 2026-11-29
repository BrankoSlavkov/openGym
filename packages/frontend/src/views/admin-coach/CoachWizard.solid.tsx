/** @jsxImportSource @solidjs/web */
import { createMemo, Show } from 'solid-js'
import { Switch } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import type { CapKey, CoachAdmin, CoachProvider, FoundServer, Patch, TestResult } from './types.ts'
import ProviderStep from './ProviderStep.solid.tsx'
import EndpointStep from './EndpointStep.solid.tsx'
import CredentialStep from './CredentialStep.solid.tsx'
import ModelStep from './ModelStep.solid.tsx'
import TestStep from './TestStep.solid.tsx'
import AdvancedFold from './AdvancedFold.solid.tsx'
import ActivityFold from './ActivityFold.solid.tsx'
interface WizardProps {
  d: CoachAdmin
  busy: boolean
  models: string[] | null
  testResult: TestResult | null
  found: FoundServer[] | null
  discover: () => Promise<void>
  patch: Patch
  load: () => Promise<void>
  loadModels: () => Promise<void>
  test: () => Promise<void>
  capBlur: (key: CapKey) => (e: FocusEvent & { currentTarget: HTMLInputElement }) => void
  disconnect: () => Promise<void>
  setTestResult: (result: TestResult | null) => void
}
export default function CoachWizard(props: WizardProps) {
  const d = () => props.d
  const meta = createMemo<CoachProvider>(() => d().providers.find((p) => p.id === d().provider) || {})
  const authState = createMemo(() => d().auth?.state)
  const authed = createMemo(
    () => authState() === 'connected' || authState() === 'not-required' || authState() === 'optional',
  )
  const needsEndpoint = createMemo(() => !!meta().baseUrl)
  const hasEndpoint = createMemo(() => !needsEndpoint() || !!d().baseUrl)
  const live = createMemo(() => d().enabled && d().runtime.ok && authed() && hasEndpoint())

  const status = createMemo(() =>
    !d().enabled ? (
      'Off. Users won’t see the Coach anywhere in the app.'
    ) : live() ? (
      <>
        On · {meta().label}
        {d().model ? ' · ' + d().model : ''}
      </>
    ) : !hasEndpoint() ? (
      'On, but no endpoint yet. Finish step 2.'
    ) : !authed() ? (
      'On, but no credential yet. Finish the Credential step.'
    ) : !d().runtime.ok ? (
      'On, but the provider can’t be reached. See the Test step.'
    ) : (
      'On'
    ),
  )

  const hasCredentialStep = createMemo(() => !!(meta().setupToken || meta().apiKey || meta().signIn === 'chatgpt'))
  const lists = createMemo(() => !!(meta().http || meta().signIn === 'chatgpt'))
  // The model this provider was explicitly GIVEN — as opposed to `d.model`, which falls back to
  // the provider's own default. Both halves of the Model step (the dropdown and the free-text
  // box) read this one value, so they cannot disagree about what is configured.
  const chosenModel = createMemo(() => d().models?.[d().provider ?? ''] || '')
  const step1Done = createMemo(() => !!d().provider)
  const step2Done = hasEndpoint
  const step3Done = authed
  const step4Done = createMemo(() => !!d().model)
  const step5Done = createMemo(() => !!props.testResult?.ok || !!d().lastSuccess)
  // Step numbers only count the steps this provider actually shows — and like any wizard,
  // only the first unfinished step stands open; everything done folds to its summary line.
  const flags = createMemo(() => [
    step1Done(),
    ...(needsEndpoint() ? [step2Done()] : []),
    ...(hasCredentialStep() ? [step3Done()] : []),
    step4Done(),
    step5Done(),
  ])
  const doneCount = createMemo(() => flags().filter(Boolean).length)
  const firstTodo = createMemo(() => flags().indexOf(false))
  const credentialNumber = () => (needsEndpoint() ? 3 : 2)
  const modelNumber = () => credentialNumber() + (hasCredentialStep() ? 1 : 0)
  const open = (n: number) => firstTodo() === n - 1
  const key = (n: number) => n + ':' + open(n)
  return (
    <div class="card" style={{ 'border-color': live() ? 'var(--acc)' : undefined }}>
      <div class="row between" style={{ 'margin-bottom': '2px' }}>
        <h2 style={{ margin: '0' }}>AI Coach</h2>
        <Switch checked={!!d().enabled} disabled={props.busy} onChange={(v) => props.patch({ enabled: v })} />
      </div>
      <div {...sx(null, adm.status)}>
        <span {...sx('adm-pill', ...pill(live() ? 'ok' : 'warn'))}>{live() ? 'ready' : 'not ready'}</span>
        <span>{status()}</span>
      </div>
      <Show when={!live()}>
        <div {...sx('adm-progress', adm.progress)} aria-hidden="true">
          <i {...sx(null, adm.progressBar)} style={{ width: Math.round((doneCount() / flags().length) * 100) + '%' }} />
        </div>
      </Show>
      <div {...sx(null, adm.lead)}>
        {live()
          ? 'Users find the Coach under Plan → Coach. This switch is the only place it can be turned off for everyone.'
          : `${doneCount()} of ${flags().length} steps done. Finish the open step and the next one unfolds.`}
      </div>

      {/* ---------- provider ---------- */}
      <ProviderStep
        n={1}
        open={open(1)}
        stepKey={key(1)}
        done={step1Done()}
        d={d()}
        meta={meta()}
        busy={props.busy}
        patch={props.patch}
        setTestResult={props.setTestResult}
      />

      {/* ---------- endpoint (compatible only) ---------- */}
      <Show when={needsEndpoint()}>
        <EndpointStep
          n={2}
          open={open(2)}
          stepKey={key(2)}
          done={step2Done()}
          d={d()}
          busy={props.busy}
          patch={props.patch}
          discover={props.discover}
          found={props.found}
          chosenModel={chosenModel()}
        />
      </Show>

      {/* ---------- credential ---------- */}
      <Show when={hasCredentialStep()}>
        <CredentialStep
          n={credentialNumber()}
          open={open(credentialNumber())}
          stepKey={key(credentialNumber())}
          done={step3Done()}
          d={d()}
          meta={meta()}
          authState={authState()}
          busy={props.busy}
          load={props.load}
          disconnect={props.disconnect}
        />
      </Show>

      {/* ---------- model ---------- */}
      <ModelStep
        n={modelNumber()}
        open={open(modelNumber())}
        stepKey={key(modelNumber())}
        done={step4Done()}
        d={d()}
        meta={meta()}
        models={props.models}
        chosenModel={chosenModel()}
        needsEndpoint={needsEndpoint()}
        lists={lists()}
        busy={props.busy}
        patch={props.patch}
        loadModels={props.loadModels}
      />

      {/* ---------- test ---------- */}
      <TestStep
        n={modelNumber() + 1}
        open={open(modelNumber() + 1)}
        stepKey={key(modelNumber() + 1)}
        done={step5Done()}
        d={d()}
        testResult={props.testResult}
        busy={props.busy}
        authed={authed()}
        hasEndpoint={hasEndpoint()}
        test={props.test}
      />

      {/* ---------- advanced ---------- */}
      <AdvancedFold d={d()} meta={meta()} busy={props.busy} patch={props.patch} capBlur={props.capBlur} />

      {/* ---------- activity ---------- */}
      <ActivityFold d={d()} />
    </div>
  )
}
