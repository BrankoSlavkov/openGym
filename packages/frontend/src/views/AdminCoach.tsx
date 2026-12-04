/** @jsxImportSource @solidjs/web */
import { action, createOptimistic, createSignal, onSettled, Switch as SolidSwitch, Match } from 'solid-js'
import { useUI } from '../store/useUI.ts'
import { useStore } from '../store/useStore.ts'
import {
  discoverCoachServers,
  getCoachAdmin,
  updateCoachConfig,
  listCoachModels,
  testCoach,
  disconnectCoach,
} from '../data/coach-admin.solid.ts'
import { readFresh } from '../data/session.solid.ts'
import { sx } from '../solid/sx.ts'
import { styles as adm } from './Admin.styles.ts'
import { message } from './admin-coach/coach-text.ts'
import type { CapKey, CoachAdmin, FoundServer, TestResult } from './admin-coach/types.ts'
import CoachHero from './admin-coach/CoachHero.solid.tsx'
import CoachWizard from './admin-coach/CoachWizard.solid.tsx'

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

export default function AdminCoach() {
  const toast = useUI.getState().toast
  const [d, setD] = createSignal<CoachAdmin | null>(null)
  const [busy, setBusy] = createOptimistic(false)
  const run = action(function* (request: () => Promise<void>) {
    setBusy(true)
    yield request()
  })
  // The models the endpoint serves, fetched on demand. Seeded from the status call when the
  // stored key already let it list them.
  const [models, setModels] = createSignal<string[] | null>(null)
  // The last "Test the Coach" outcome, shown inline where the button is rather than only as a
  // toast that is gone before anyone has read the provider's reason.
  const [result, setTestResult] = createSignal<TestResult | null>(null)
  const [testResult, showTestPending] = createOptimistic(() => result())
  // Model servers found next to the api (Ollama, LM Studio, llama.cpp), after "Find".
  const [found, setFound] = createSignal<FoundServer[] | null>(null)
  const discover = () =>
    run(async () => {
      try {
        const r = await discoverCoachServers()
        setFound(r.found || [])
      } catch (e) {
        toast(message(e))
      }
    })

  // Every change on this card ends in load(), so load() also re-reads /api/config. The app reads
  // that once per boot, and the Plan tab's Coach card hangs off it: without the re-read, an admin
  // who has just switched the Coach on and connected it finds no Coach anywhere until a reload,
  // which reads as a setup that failed (Discord #install-help, 2026-09-19).
  const load = () =>
    readFresh(getCoachAdmin)
      .then((r) => {
        setD(r)
        setModels(r.knownModels || null)
        void useStore.getState().refreshConfig()
      })
      .catch((e) => toast(e.message || 'Failed to load'))
  onSettled(() => {
    void load()
  })

  const patch = (body: Record<string, unknown>) =>
    run(async () => {
      try {
        await updateCoachConfig(body)
        await load()
      } catch (e) {
        toast(message(e))
      }
    })
  const loadModels = () =>
    run(async () => {
      try {
        const r = await listCoachModels()
        if (r.ok) {
          const list = r.models || []
          setModels(list)
          toast(list.length + ' models')
        } else toast(r.error || 'Could not list models')
      } catch (e) {
        toast(message(e))
      }
    })
  const test = action(function* () {
    setBusy(true)
    showTestPending({ pending: true })
    try {
      // The server gives the provider up to 90 s for this round-trip (api/coach/jobs.js testRun),
      // longer than api()'s default for a request; a slow local model must still get its answer.
      const r = (yield testCoach()) as TestResult
      setTestResult(r)
      toast(r.ok ? 'Coach test passed' : 'Test failed')
      yield load()
    } catch (e) {
      setTestResult({ ok: false, error: message(e) })
      toast(message(e))
    }
  })
  // A number input hands back "" for anything it cannot parse, and +"" is 0, which the hint on
  // this card calls "no limit". So an admin who cleared the box to retype and clicked elsewhere
  // had just uncapped daily spend on their API key, silently. An empty box is no change now: the
  // stored value goes back into it and nothing is written. Removing the cap takes typing a 0.
  const capBlur = (key: CapKey) => (e: FocusEvent & { currentTarget: HTMLInputElement }) => {
    const status = d()
    if (!status) return
    if (e.currentTarget.value.trim() === '') {
      e.currentTarget.value = String(status.caps[key])
      return
    }
    if (+e.currentTarget.value !== status.caps[key])
      void patch({ caps: { ...status.caps, [key]: +e.currentTarget.value } })
  }
  const disconnect = () =>
    run(async () => {
      try {
        await disconnectCoach({ provider: d()?.provider })
        toast('Credential removed')
        await load()
      } catch (e) {
        toast(message(e))
      }
    })

  return (
    <SolidSwitch
      fallback={
        <div class="card">
          <div class="muted small">Loading Coach status…</div>
        </div>
      }
    >
      <Match when={d()?.disabledByEnv}>
        <div class="card">
          <h2 style={{ margin: '0 0 6px' }}>AI Coach</h2>
          <div {...sx(null, adm.lead)}>
            Force-disabled by <code>COACH_DISABLED</code> in the server's environment. Remove that variable and restart
            to configure the Coach here.
          </div>
        </div>
      </Match>
      <Match when={d() && !d()?.enabled}>
        <div class="card">
          <CoachHero busy={busy()} patch={patch} />
        </div>
      </Match>
      <Match when={d()}>
        {(status) => (
          <CoachWizard
            d={status()}
            busy={busy()}
            models={models()}
            testResult={testResult()}
            found={found()}
            discover={discover}
            patch={patch}
            load={load}
            loadModels={loadModels}
            test={test}
            capBlur={capBlur}
            disconnect={disconnect}
            setTestResult={setTestResult}
          />
        )}
      </Match>
    </SolidSwitch>
  )
}
