import { useEffect, useState, type FocusEvent } from 'react'
import { useUI } from '../store/useUI.ts'
import { useStore } from '../store/useStore.ts'
import { api } from '../lib/api.ts'
import { Switch } from '../components/ui.tsx'
import { sx } from '../lib/sx.ts'
import { styles as adm, pill } from './Admin.styles.ts'
import { message } from './admin-coach/coach-text.ts'
import type { CapKey, CoachAdmin, CoachProvider, FoundServer, TestResult } from './admin-coach/types.ts'
import CoachHero from './admin-coach/CoachHero.tsx'
import ProviderStep from './admin-coach/ProviderStep.tsx'
import EndpointStep from './admin-coach/EndpointStep.tsx'
import CredentialStep from './admin-coach/CredentialStep.tsx'
import ModelStep from './admin-coach/ModelStep.tsx'
import TestStep from './admin-coach/TestStep.tsx'
import AdvancedFold from './admin-coach/AdvancedFold.tsx'
import ActivityFold from './admin-coach/ActivityFold.tsx'

/* The operator's side of the Coach, laid out as a guided setup: one master switch, numbered
   steps that each say what they are for, and everything an owner rarely needs folded away
   under "Advanced" and "Activity". Like the rest of the admin dashboard this is deliberately
   English-only — it isn't part of the translated end-user surface.

   What it never shows: anybody's intake answers, payloads or proposals. An admin can enable
   the feature and see that jobs ran; they cannot read what their users asked it.

   This is the ONLY place the Coach can be switched off for everyone. Users can decline the
   consent screen for themselves, but they cannot disable the feature — that is an operator
   decision, so it lives with the operator. */

// The steps, folds and sheets live in ./admin-coach/, one per file.
export { headersToText, parseHeadersText } from './admin-coach/coach-text.ts'

export default function AdminCoach() {
  const toast = useUI((s) => s.toast)
  const [d, setD] = useState<CoachAdmin | null>(null)
  const [busy, setBusy] = useState(false)
  // The models the endpoint serves, fetched on demand. Seeded from the status call when the
  // stored key already let it list them.
  const [models, setModels] = useState<string[] | null>(null)
  // The last "Test the Coach" outcome, shown inline where the button is rather than only as a
  // toast that is gone before anyone has read the provider's reason.
  const [testResult, setTestResult] = useState<TestResult | null>(null)
  // Model servers found next to the api (Ollama, LM Studio, llama.cpp), after "Find".
  const [found, setFound] = useState<FoundServer[] | null>(null)
  const discover = async () => {
    setBusy(true)
    try {
      const r = await api<{ found?: FoundServer[] }>('/api/admin/coach/discover', { method: 'POST', body: '{}' })
      setFound(r.found || [])
    } catch (e) {
      toast(message(e))
    }
    setBusy(false)
  }

  // Every change on this card ends in load(), so load() also re-reads /api/config. The app reads
  // that once per boot, and the Plan tab's Coach card hangs off it: without the re-read, an admin
  // who has just switched the Coach on and connected it finds no Coach anywhere until a reload,
  // which reads as a setup that failed (Discord #install-help, 2026-09-19).
  const load = () =>
    api<CoachAdmin>('/api/admin/coach')
      .then((r) => {
        setD(r)
        setModels(r.knownModels || null)
        void useStore.getState().refreshConfig()
      })
      .catch((e) => toast(e.message || 'Failed to load'))
  useEffect(() => {
    void load()
  }, [])

  const patch = async (body: Record<string, unknown>) => {
    setBusy(true)
    try {
      await api('/api/admin/coach/config', { method: 'POST', body: JSON.stringify(body) })
      await load()
    } catch (e) {
      toast(message(e))
    }
    setBusy(false)
  }
  const loadModels = async () => {
    setBusy(true)
    try {
      const r = await api<{ ok?: boolean; models?: string[]; error?: string }>('/api/admin/coach/models', {
        method: 'POST',
        body: '{}',
      })
      if (r.ok) {
        const list = r.models || []
        setModels(list)
        toast(list.length + ' models')
      } else toast(r.error || 'Could not list models')
    } catch (e) {
      toast(message(e))
    }
    setBusy(false)
  }
  const test = async () => {
    setBusy(true)
    setTestResult({ pending: true })
    try {
      // The server gives the provider up to 90 s for this round-trip (api/coach/jobs.js testRun),
      // longer than api()'s default for a request; a slow local model must still get its answer.
      const r = await api<TestResult>('/api/admin/coach/test', { method: 'POST', body: '{}', timeout: 150000 })
      setTestResult(r)
      toast(r.ok ? 'Coach test passed' : 'Test failed')
      await load()
    } catch (e) {
      setTestResult({ ok: false, error: message(e) })
      toast(message(e))
    }
    setBusy(false)
  }
  // A number input hands back "" for anything it cannot parse, and +"" is 0, which the hint on
  // this card calls "no limit". So an admin who cleared the box to retype and clicked elsewhere
  // had just uncapped daily spend on their API key, silently. An empty box is no change now: the
  // stored value goes back into it and nothing is written. Removing the cap takes typing a 0.
  const capBlur = (key: CapKey) => (e: FocusEvent<HTMLInputElement>) => {
    if (!d) return
    if (e.target.value.trim() === '') {
      e.target.value = String(d.caps[key])
      return
    }
    if (+e.target.value !== d.caps[key]) void patch({ caps: { ...d.caps, [key]: +e.target.value } })
  }
  const disconnect = async () => {
    setBusy(true)
    try {
      await api('/api/admin/coach/disconnect', { method: 'POST', body: JSON.stringify({ provider: d?.provider }) })
      toast('Credential removed')
      await load()
    } catch (e) {
      toast(message(e))
    }
    setBusy(false)
  }

  if (!d)
    return (
      <div className="card">
        <div className="muted small">Loading Coach status…</div>
      </div>
    )

  if (d.disabledByEnv)
    return (
      <div className="card">
        <h2 style={{ margin: '0 0 6px' }}>AI Coach</h2>
        <div {...sx(null, adm.lead)}>
          Force-disabled by <code>COACH_DISABLED</code> in the server's environment. Remove that variable and restart to
          configure the Coach here.
        </div>
      </div>
    )

  const meta: CoachProvider = d.providers.find((p) => p.id === d.provider) || {}
  const authState = d.auth?.state
  const authed = authState === 'connected' || authState === 'not-required' || authState === 'optional'
  const needsEndpoint = !!meta.baseUrl
  const hasEndpoint = !needsEndpoint || !!d.baseUrl
  const live = d.enabled && d.runtime.ok && authed && hasEndpoint

  const status = !d.enabled ? (
    'Off. Users won’t see the Coach anywhere in the app.'
  ) : live ? (
    <>
      On · {meta.label}
      {d.model ? ' · ' + d.model : ''}
    </>
  ) : !hasEndpoint ? (
    'On, but no endpoint yet. Finish step 2.'
  ) : !authed ? (
    'On, but no credential yet. Finish the Credential step.'
  ) : !d.runtime.ok ? (
    'On, but the provider can’t be reached. See the Test step.'
  ) : (
    'On'
  )

  const hasCredentialStep = !!(meta.setupToken || meta.apiKey || meta.signIn === 'chatgpt')
  const lists = !!(meta.http || meta.signIn === 'chatgpt')
  // The model this provider was explicitly GIVEN — as opposed to `d.model`, which falls back to
  // the provider's own default. Both halves of the Model step (the dropdown and the free-text
  // box) read this one value, so they cannot disagree about what is configured.
  const chosenModel = (d.provider && d.models?.[d.provider]) || ''
  const step1Done = !!d.provider
  const step2Done = hasEndpoint
  const step3Done = authed
  const step4Done = !!d.model
  const step5Done = !!testResult?.ok || !!d.lastSuccess
  // Step numbers only count the steps this provider actually shows — and like any wizard,
  // only the first unfinished step stands open; everything done folds to its summary line.
  const flags = [
    step1Done,
    ...(needsEndpoint ? [step2Done] : []),
    ...(hasCredentialStep ? [step3Done] : []),
    step4Done,
    step5Done,
  ]
  const doneCount = flags.filter(Boolean).length
  const firstTodo = flags.indexOf(false)
  let n = 1
  let idx = 0
  const num = () => n++
  const stepAt = () => {
    const i = idx++
    return { open: i === (firstTodo === -1 ? -1 : firstTodo), stepKey: i + ':' + (i === firstTodo) }
  }

  // Off = a quiet, optional feature: one clean pitch and one button, no half-dimmed controls.
  if (!d.enabled)
    return (
      <div className="card">
        <CoachHero busy={busy} patch={patch} />
      </div>
    )

  return (
    <div className="card" style={{ borderColor: live ? 'var(--acc)' : undefined }}>
      <div className="row between" style={{ marginBottom: 2 }}>
        <h2 style={{ margin: 0 }}>AI Coach</h2>
        <Switch checked={!!d.enabled} disabled={busy} onChange={(v) => patch({ enabled: v })} />
      </div>
      <div {...sx(null, adm.status)}>
        <span {...sx('adm-pill', ...pill(live ? 'ok' : 'warn'))}>{live ? 'ready' : 'not ready'}</span>
        <span>{status}</span>
      </div>
      {!live && (
        <div {...sx('adm-progress', adm.progress)} aria-hidden="true">
          <i {...sx(null, adm.progressBar)} style={{ width: Math.round((doneCount / flags.length) * 100) + '%' }} />
        </div>
      )}
      <div {...sx(null, adm.lead)}>
        {live
          ? 'Users find the Coach under Plan → Coach. This switch is the only place it can be turned off for everyone.'
          : `${doneCount} of ${flags.length} steps done. Finish the open step and the next one unfolds.`}
      </div>

      {d.enabled && (
        <>
          {/* ---------- provider ---------- */}
          <ProviderStep
            n={num()}
            {...stepAt()}
            done={step1Done}
            d={d}
            meta={meta}
            busy={busy}
            patch={patch}
            setTestResult={setTestResult}
          />

          {/* ---------- endpoint (compatible only) ---------- */}
          {needsEndpoint && (
            <EndpointStep
              n={num()}
              {...stepAt()}
              done={step2Done}
              d={d}
              busy={busy}
              patch={patch}
              discover={discover}
              found={found}
              chosenModel={chosenModel}
            />
          )}

          {/* ---------- credential ---------- */}
          {hasCredentialStep && (
            <CredentialStep
              n={num()}
              {...stepAt()}
              done={step3Done}
              d={d}
              meta={meta}
              authState={authState}
              busy={busy}
              load={load}
              disconnect={disconnect}
            />
          )}

          {/* ---------- model ---------- */}
          <ModelStep
            n={num()}
            {...stepAt()}
            done={step4Done}
            d={d}
            meta={meta}
            models={models}
            chosenModel={chosenModel}
            needsEndpoint={needsEndpoint}
            lists={lists}
            busy={busy}
            patch={patch}
            loadModels={loadModels}
          />

          {/* ---------- test ---------- */}
          <TestStep
            n={num()}
            {...stepAt()}
            done={step5Done}
            d={d}
            testResult={testResult}
            busy={busy}
            authed={authed}
            hasEndpoint={hasEndpoint}
            test={test}
          />

          {/* ---------- advanced ---------- */}
          <AdvancedFold d={d} meta={meta} busy={busy} patch={patch} capBlur={capBlur} />

          {/* ---------- activity ---------- */}
          <ActivityFold d={d} />
        </>
      )}
    </div>
  )
}
