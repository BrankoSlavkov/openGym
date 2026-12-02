/** @jsxImportSource @solidjs/web */
// Coach → "Use your subscription" (sub-connect-146), in Solid (migration-plan.md, C6; was
// Assistants.tsx): Claude, ChatGPT or Gemini on the plan people already pay for, by adding openGym to
// that app as a connector (lib/assistants.ts says why it is this and not a sign-in to the
// subscription). One screen: the address to paste, three cards with three steps each, a live
// "Connected via Claude" once the assistant has used its token, and the connected assistants with a
// way to cut them off. Where no assistant could reach this openGym (a phone on its own, connectors
// off, an address only the home network knows) it says so plainly and points at what works instead.
// The tokens are views/assistants/create-connectors.solid.ts.
import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { nav } from '../lib/nav.ts'
import { copyText } from '../lib/clipboard.ts'
import { fmtAgo } from '../lib/format.ts'
import { mcpAddress, tokenLine } from '../lib/api-tokens-core.ts'
import { assistantById, connectorsOf, reachability, MCP_REMOTE_DOCS } from '../lib/assistants.ts'
import { sx } from '../solid/sx.ts'
import Icon from '../components/Icon.solid.tsx'
import { Button, Row, Section } from '../components/ui.solid.ts'
import { x } from './assistants/assistants.styles.ts'
import { createConnectors } from './assistants/create-connectors.solid.ts'
import AssistantCards from './assistants/AssistantCards.solid.tsx'
import AssistantDetail from './assistants/AssistantDetail.solid.tsx'
import Unavailable from './assistants/Unavailable.solid.tsx'

export default function Assistants() {
  const user = useStore.select((s) => s.user)
  const mcp = useStore.select((s) => !!(s.user && s.config?.mcp))
  const [pick, setPick] = createSignal<string | null>(null)
  const address = mcpAddress()
  const reach = reachability(address)
  const c = createConnectors({ mcp, pick })
  const connected = createMemo(() => connectorsOf(c.tokens()))

  createEffect(user, (u) => {
    if (u) void useStore.getState().refreshConfig?.()
  })
  const copy = async () => {
    if (await copyText(address)) useUI.getState().toast('Copied')
  }

  return (
    <div class="narrow as-page">
      <div class="hdr">
        <button class="iconbtn" data-back="/settings" onClick={() => nav(-1)} aria-label="Back">
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: '1', 'margin-inline-start': '12px' }}>
          <h1>Use your subscription</h1>
        </div>
      </div>
      <p {...sx(null, x.lead)}>
        Already paying for Claude, ChatGPT or Gemini? Add RepLedger to that app as a connector. It reads your training
        and writes routines, on the plan you already have. No API key, no second bill.
      </p>

      <Show when={mcp()} fallback={<Unavailable />}>
        <Section
          title="Your server address"
          footer={
            reach === 'public' ? (
              'Paste it where the app asks for a connector or MCP server URL.'
            ) : (
              <span {...sx(null, x.warn)}>
                {reach === 'http'
                  ? 'This address is plain http. The assistants only connect over https, so put RepLedger behind https first.'
                  : 'This address only works on your home network. The assistant calls from the internet, so it needs a public https address, like a Cloudflare tunnel or a reverse proxy.'}
              </span>
            )
          }
        >
          <div {...sx('as-addr', x.addr)}>
            <code {...sx(null, x.addrCode)} translate="no">
              {address}
            </code>
            <div {...sx(null, x.addrBtns)}>
              <Button size="sm" variant="tinted" icon="copy" onClick={() => void copy()}>
                Copy server address
              </Button>
            </div>
          </div>
        </Section>

        <AssistantCards tokens={c.tokens()} pick={pick()} onPick={(id) => setPick((p) => (p === id ? null : id))} />

        <Show when={c.picked()} keyed>
          {(a) => (
            <AssistantDetail
              assistant={a}
              conn={c.conn()}
              checking={c.checking()}
              onCheck={() => void c.check()}
              onCopy={() => void copy()}
            />
          )}
        </Show>

        <Section
          title="Connected assistants"
          footer={
            connected().length
              ? 'Each one sees and changes only what you allowed when it signed in.'
              : 'None yet. The steps above take about a minute.'
          }
        >
          <For each={connected()}>
            {(tok) => {
              const a = () => assistantById(tok.connector.assistant)
              return (
                <Row
                  icon="chat"
                  iconTint={a()?.tint || 'var(--grey)'}
                  title={a()?.name || tok.connector.client || tok.name}
                  subtitle={[tokenLine(tok.scopes), tok.used ? `Used ${fmtAgo(tok.used)}` : 'Never used'].join(' · ')}
                  value="Disconnect"
                  accessory="none"
                  onClick={() => c.revoke(tok)}
                />
              )
            }}
          </For>
        </Section>
        <p class="sect-f">
          How it works and what each app needs:{' '}
          <a href={MCP_REMOTE_DOCS} target="_blank" rel="noopener noreferrer">
            docs/MCP_REMOTE.md
          </a>
        </p>
      </Show>
    </div>
  )
}
