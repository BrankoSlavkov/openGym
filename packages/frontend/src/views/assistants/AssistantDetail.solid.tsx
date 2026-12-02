/** @jsxImportSource @solidjs/web */
// The open card of "Use your subscription" (migration-plan.md, C6; was inline in Assistants.tsx):
// what the plan needs, three steps, the buttons, and a live status that turns green once the
// assistant has signed in and used openGym.
import { For, Match, Show, Switch as Branch } from 'solid-js'
import type { ApiToken } from '../../generated/models/index.ts'
import type { ASSISTANTS } from '../../lib/assistants.ts'
import { fmtAgo } from '../../lib/format.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import Button from '../../components/Button.solid.tsx'
import { x } from './assistants.styles.ts'
import { openTab } from './open-tab.ts'

interface DetailProps {
  assistant: (typeof ASSISTANTS)[number]
  conn: ApiToken | null
  checking: boolean
  onCheck: () => void
  onCopy: () => void
}

export default function AssistantDetail(props: DetailProps) {
  const a = () => props.assistant
  const used = () => props.conn?.used
  return (
    <div {...sx(null, x.detail)}>
      <p {...sx(null, x.plan)}>
        <b {...sx(null, x.planTitle)}>What you need</b> {a().plan()}
      </p>
      <ol {...sx('as-steps', x.steps)}>
        <For each={a().steps()}>
          {(s, i) => (
            <li {...sx(null, x.step)}>
              <span {...sx(null, x.stepNum)} aria-hidden="true">
                {i() + 1}
              </span>
              <span>{s}</span>
            </li>
          )}
        </For>
      </ol>
      <div {...sx(null, x.btns)}>
        <Button variant="primary" icon="link" onClick={() => openTab(a().settingsUrl)}>
          {`Open ${a().name}`}
        </Button>
        <Button variant="tinted" icon="copy" onClick={() => props.onCopy()}>
          Copy server address
        </Button>
      </div>
      <div {...sx(['as-status', !!used() && 'ok'], x.status, !!used() && x.statusOk)} role="status" aria-live="polite">
        <Branch
          fallback={
            <>
              <Icon name="hourglass" {...sx(null, x.statusIcon)} />
              <span>
                <b {...sx(null, x.statusTitle)}>Not connected yet</b>
                {`This turns green by itself once ${a().name} has signed in and used RepLedger.`}
              </span>
            </>
          }
        >
          <Match when={used()}>
            {(at) => (
              <>
                <Icon name="checkCircle" {...sx(null, x.statusIcon, x.statusIconOk)} />
                <span>
                  <b {...sx(null, x.statusTitle)}>{`Connected via ${a().name}`}</b>
                  {`Last used ${fmtAgo(at())}`}
                </span>
              </>
            )}
          </Match>
          <Match when={props.conn}>
            <Icon name="hourglass" {...sx(null, x.statusIcon)} />
            <span>
              <b {...sx(null, x.statusTitle)}>Signed in</b>
              {`Waiting for ${a().name} to call. Ask it something about your training.`}
            </span>
          </Match>
        </Branch>
      </div>
      <Show
        when={used()}
        fallback={
          <Button size="sm" icon="reset" disabled={props.checking} onClick={() => props.onCheck()}>
            {props.checking ? 'Checking…' : 'Test the connection'}
          </Button>
        }
      >
        <p {...sx(null, x.try)}>{a().tryIt()}</p>
      </Show>
    </div>
  )
}
