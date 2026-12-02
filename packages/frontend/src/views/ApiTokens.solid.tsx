/** @jsxImportSource @solidjs/web */
/* Settings → Connections → API tokens (docs/API_TOKENS.md), in Solid (migration-plan.md, C5; was
   ApiTokens.tsx): a token per program (an AI assistant over MCP, a planner, a script), each seeing and
   changing only what is ticked, revoked here. The server keeps only a hash, so a new token is shown
   once. Reads and writes go through src/data/. The React Settings draws it through a SolidIsland
   until Settings is Solid (D). */
import { createSignal, For, onCleanup, onSettled, runWithOwner, Show } from 'solid-js'
import { revalidate } from '@solidjs/router'
import type { ApiToken, TokensList200 } from '../generated/models/index.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { copyText } from '../lib/clipboard.ts'
import { fmtAgo } from '../lib/format.ts'
import { errText, mcpAddress, tokenLine } from '../lib/api-tokens-core.ts'
import { listTokens, revokeToken } from '../data/index.solid.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { confirmSheet } from '../components/sheets/ConfirmSheet.solid.tsx'
import { Section, Row } from '../components/ui.solid.ts'
import TokenDetail from './api-tokens/TokenDetail.solid.tsx'
import NewToken from './api-tokens/NewToken.solid.tsx'

const MCP_REMOTE_DOCS = 'https://github.com/DuarteSantos8/openGym/blob/main/docs/MCP_REMOTE.md'
const toast = (msg: string) => useUI.getState().toast(msg)
const usedLine = (used: number | null | undefined) => (used ? `Used ${fmtAgo(used)}` : 'Never used')

// A fresh copy of the list, read outside any owner (the query neither tracks nor needs the router).
const freshTokens = () =>
  runWithOwner(null, () => {
    revalidate(listTokens.key)
    return listTokens()
  })

export default function ApiTokensPage() {
  const configMcp = useStore.select((s) => !!s.config?.mcp)
  const [data, setData] = createSignal<TokensList200 | null>(null)
  const [error, setError] = createSignal(false)
  let gone = false
  onCleanup(() => (gone = true))
  const load = () =>
    freshTokens()
      .then((d) => {
        if (gone) return
        setData(d)
        setError(false)
      })
      .catch(() => {
        if (!gone) setError(true)
      })
  onSettled(() => void load())
  const keepTokens = (tokens: ApiToken[] | undefined) => setData((cur) => ({ ...cur, tokens }))
  const mcp = () => !!data()?.mcp || configMcp()
  const address = mcpAddress()
  const tokens = () => data()?.tokens || []

  const open = (tok: ApiToken) =>
    openSolidSheet((close) => (
      <TokenDetail
        tok={tok}
        close={close}
        onRevoked={(d) => {
          keepTokens(d.tokens)
          toast('Token revoked')
        }}
      />
    ))
  const add = () =>
    openSolidSheet((close) => (
      <NewToken close={close} defaultDays={data()?.defaultDays || 90} onMade={(d) => keepTokens(d.tokens)} />
    ))
  const revokeAll = () =>
    confirmSheet({
      title: 'Revoke all tokens?',
      message: 'Every program using one stops getting in right away.',
      confirmText: 'Revoke all',
      danger: true,
      onConfirm: () =>
        void revokeToken()
          .then((d) => {
            keepTokens(d.tokens)
            toast('Token revoked')
          })
          .catch((e: unknown) => toast(errText(e))),
    })

  return (
    <>
      <p class="sect-f intg-intro">
        A token lets one program, like an AI assistant, see or change only what you tick. Never more than you can, and
        only your own profile.
      </p>
      <Show when={error()}>
        <Section>
          <Row
            icon="warning"
            iconTint="var(--orange)"
            title="Could not reach your server"
            subtitle="Tap to try again"
            onClick={() => void load()}
          />
        </Section>
      </Show>
      <Show when={mcp()}>
        <Section
          title="MCP address"
          footer="Add it as a custom connector in Claude or ChatGPT and sign in with RepLedger when it asks. Other assistants take a token from below."
        >
          <Row
            icon="plug"
            iconTint="var(--purple)"
            title={
              <span translate="no" class="tok-url">
                {address}
              </span>
            }
            accessory="none"
            onClick={() => void copyText(address).then((ok) => ok && toast('Copied'))}
            value="Copy"
          />
          <Row
            icon="chat"
            iconTint="var(--acc)"
            title="Step by step for Claude, ChatGPT and Gemini"
            accessory="chevron"
            onClick={() => {
              window.location.hash = '#/assistants'
            }}
          />
        </Section>
      </Show>
      <Section
        title="Your tokens"
        footer={tokens().length ? null : 'No tokens yet. Make one for each program, so you can revoke them one by one.'}
      >
        <For each={tokens()} keyed={(tok) => tok.id}>
          {(tok) => (
            <Row
              icon="key"
              iconTint="var(--purple)"
              title={tok().name}
              accessory="chevron"
              onClick={() => open(tok())}
              subtitle={[tokenLine(tok().scopes), usedLine(tok().used)].join(' · ')}
            />
          )}
        </For>
        <Row icon="plus" iconTint="var(--acc)" title="New token" onClick={add} />
      </Section>
      <Show when={tokens().length > 1}>
        <Section>
          <Row icon="trash" danger title="Revoke all tokens" onClick={revokeAll} />
        </Section>
      </Show>
      <p class="sect-f">
        How to connect an assistant:{' '}
        <a href={MCP_REMOTE_DOCS} target="_blank" rel="noopener noreferrer">
          docs/MCP_REMOTE.md
        </a>
      </p>
    </>
  )
}
