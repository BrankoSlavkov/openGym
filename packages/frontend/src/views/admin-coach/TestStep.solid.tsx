/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import type { CoachAdmin, StepSlot, TestResult } from './types.ts'
import Step from './Step.solid.tsx'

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
export default function TestStep(props: TestStepProps) {
  return (
    <Step
      n={props.n}
      title="Test"
      hint={props.done ? 'passed' : 'one real round trip, no user data'}
      done={props.done}
      open={props.open}
      stepKey={props.stepKey}
      forceOpen={!!props.testResult}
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
          disabled={props.busy || !props.authed || !props.hasEndpoint}
          onClick={props.test}
        >
          Test the Coach
        </Button>
      </div>
      <Show when={!props.authed || !props.hasEndpoint}>
        <div {...sx(null, adm.hint)} style={{ margin: '6px 0 0' }}>
          {!props.hasEndpoint ? 'Finish the Endpoint step first.' : 'Finish the Credential step first.'}
        </div>
      </Show>
      <Show when={props.testResult}>
        <div
          {...sx(
            ['adm-result', !props.testResult!.pending && (props.testResult!.ok ? 'ok' : 'bad')],
            adm.result,
            !props.testResult!.pending && (props.testResult!.ok ? adm.resultOk : adm.resultBad),
          )}
        >
          {props.testResult!.pending ? (
            'Asking the provider…'
          ) : props.testResult!.ok ? (
            <>
              <b {...sx(null, adm.resultTitle)}>Passed</b>
              {props.testResult!.version
                ? 'Provider: ' + props.testResult!.version
                : 'The provider answered as expected.'}
            </>
          ) : (
            <>
              <b {...sx(null, adm.resultTitle)}>Failed</b>
              {props.testResult!.error || 'No answer from the provider.'}
            </>
          )}
        </div>
      </Show>
      <div {...sx(null, adm.kv)} style={{ 'margin-top': '10px' }}>
        <span {...sx(null, adm.key)}>Runtime</span>
        <span {...sx(null, adm.value)}>
          {props.d.runtime.ok ? (
            <span {...sx('adm-pill', ...pill('ok'))}>ready</span>
          ) : (
            <span {...sx('adm-pill', ...pill('bad'))}>missing</span>
          )}
          {props.d.runtime.version ? <div class="dim small">{props.d.runtime.version}</div> : null}
          {!props.d.runtime.ok && props.d.runtime.error ? (
            <div class="small" style={{ color: 'var(--red)' }}>
              {props.d.runtime.error}
            </div>
          ) : null}
        </span>
      </div>
    </Step>
  )
}
