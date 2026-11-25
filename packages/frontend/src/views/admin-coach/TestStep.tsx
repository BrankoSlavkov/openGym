import { Button } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import type { CoachAdmin, StepSlot, TestResult } from './types.ts'
import Step from './Step.tsx'

interface TestStepProps extends StepSlot {
  done: boolean
  d: CoachAdmin
  testResult: TestResult | null
  busy: boolean
  authed: boolean
  hasEndpoint: boolean
  test: () => Promise<void>
}
// The test step: one real round trip to the provider, and whether its runtime is there.
export default function TestStep({
  n,
  open,
  stepKey,
  done,
  d,
  testResult,
  busy,
  authed,
  hasEndpoint,
  test,
}: TestStepProps) {
  return (
    <Step
      n={n}
      title="Test"
      hint={done ? 'passed' : 'one real round trip, no user data'}
      done={done}
      open={open}
      stepKey={stepKey}
      forceOpen={!!testResult}
    >
      <div {...sx(null, adm.hint)}>
        Sends one tiny question to the provider and checks the answer. No training data is involved. Do this after every
        change above.
      </div>
      <div {...sx(null, adm.actions)}>
        <Button
          {...sx(null, adm.actionBtn)}
          size="sm"
          variant="primary"
          icon="check"
          disabled={busy || !authed || !hasEndpoint}
          onClick={test}
        >
          Test the Coach
        </Button>
      </div>
      {(!authed || !hasEndpoint) && (
        <div {...sx(null, adm.hint)} style={{ margin: '6px 0 0' }}>
          {!hasEndpoint ? 'Finish the Endpoint step first.' : 'Finish the Credential step first.'}
        </div>
      )}
      {testResult && (
        <div
          {...sx(
            ['adm-result', !testResult.pending && (testResult.ok ? 'ok' : 'bad')],
            adm.result,
            !testResult.pending && (testResult.ok ? adm.resultOk : adm.resultBad),
          )}
        >
          {testResult.pending ? (
            'Asking the provider…'
          ) : testResult.ok ? (
            <>
              <b {...sx(null, adm.resultTitle)}>Passed</b>
              {testResult.version ? 'Provider: ' + testResult.version : 'The provider answered as expected.'}
            </>
          ) : (
            <>
              <b {...sx(null, adm.resultTitle)}>Failed</b>
              {testResult.error || 'No answer from the provider.'}
            </>
          )}
        </div>
      )}
      <div {...sx(null, adm.kv)} style={{ marginTop: 10 }}>
        <span {...sx(null, adm.key)}>Runtime</span>
        <span {...sx(null, adm.value)}>
          {d.runtime.ok ? (
            <span {...sx('adm-pill', ...pill('ok'))}>ready</span>
          ) : (
            <span {...sx('adm-pill', ...pill('bad'))}>missing</span>
          )}
          {d.runtime.version ? <div className="dim small">{d.runtime.version}</div> : null}
          {!d.runtime.ok && d.runtime.error ? (
            <div className="small" style={{ color: 'var(--red)' }}>
              {d.runtime.error}
            </div>
          ) : null}
        </span>
      </div>
    </Step>
  )
}
