/** @jsxImportSource @solidjs/web */
/* The consent screen of the MCP connector's sign-in (api/oauth.js, docs/MCP_REMOTE.md), in Solid
   (migration-plan.md, C5; was Connect.tsx): Claude, ChatGPT or another assistant sent the browser
   here. It says who is asking and where the answer goes, lets the person pick what it may see and
   change, and only then makes the token. The request and the answer go through src/data/. */
import { createEffect, createSignal, Match, onCleanup, runWithOwner, Show, Switch } from 'solid-js'
import { revalidate } from '@solidjs/router'
import * as stylex from '@stylexjs/stylex'
import type { TokenScopes } from '../generated/models/index.ts'
import { answerConnector, getConnectorRequest, type ConnectorRequest } from '../data/index.solid.ts'
import { errText, seesNothing } from '../lib/api-tokens-core.ts'
import { nav } from '../lib/nav.ts'
import { sx } from '../solid/sx.ts'
import Icon from '../components/Icon.solid.tsx'
import { Section, Button } from '../components/ui.solid.ts'
import type { ScreenProps } from '../shell/solid-views.ts'
import ScopeSection from './api-tokens/ScopeSection.solid.tsx'
import EndsRow from './api-tokens/EndsRow.solid.tsx'

// The MCP connector's consent screen (was in coach.css).
const styles = stylex.create({
  page: { paddingTop: 24 },
  head: { textAlign: 'center', marginBottom: 18 },
  title: { fontSize: 'var(--fs-title2)', margin: '12px 0 6px' },
  icon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'var(--acc-soft)',
    color: 'var(--acc)',
    fontSize: 26,
  },
})

// What the assistant asked for, else enough to read the training and plan it.
const DEFAULT_SCOPES: TokenScopes = {
  workouts: 'view',
  plans: 'apply',
  bodyweight: 'view',
  measurements: 'off',
  notes: 'off',
}
const askedScopes = (r: ConnectorRequest) =>
  r.scopes && Object.values(r.scopes).some((v) => v !== 'off') ? r.scopes : DEFAULT_SCOPES

// The request read fresh, outside any owner (the query neither tracks nor needs the router).
const freshRequest = (id: string) =>
  runWithOwner(null, () => {
    revalidate(getConnectorRequest.key)
    return getConnectorRequest(id)
  })

export default function Connect(props: Partial<ScreenProps>) {
  const id = () => props.params?.id || ''
  const [req, setReq] = createSignal<ConnectorRequest | null>(null)
  const [gone, setGone] = createSignal(false)
  const [scopes, setScopes] = createSignal<TokenScopes | null>(null)
  const [days, setDays] = createSignal(90)
  const [busy, setBusy] = createSignal(false)
  const [problem, setProblem] = createSignal<string | null>(null)
  let left = false
  onCleanup(() => (left = true))

  createEffect(id, (rid) => {
    freshRequest(rid)
      .then((r) => {
        if (left) return
        setReq(r)
        setScopes(askedScopes(r))
      })
      .catch(() => {
        if (!left) setGone(true)
      })
  })

  const answer = async (yes: boolean) => {
    const picked = scopes()
    if (yes && seesNothing(picked)) {
      setProblem('Pick at least one thing it may see.')
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const r = await answerConnector(
        yes ? { id: id(), yes: true, scopes: picked ?? {}, days: days() } : { id: id(), yes: false },
      )
      window.location.assign(r.redirect)
    } catch (e) {
      setProblem(errText(e))
      setBusy(false)
    }
  }

  return (
    <Switch>
      <Match when={gone()}>
        <div {...sx('narrow', styles.page)}>
          <h1>This sign-in has expired</h1>
          <p class="intg-lead">Start it again from the assistant. It only waits ten minutes.</p>
          <Button onClick={() => nav('/home')}>Back to RepLedger</Button>
        </div>
      </Match>
      <Match when={!req() || !scopes()}>
        <div {...sx('narrow', styles.page)}>
          <p class="intg-lead">Loading…</p>
        </div>
      </Match>
      <Match when={req()}>
        {(r) => (
          <div {...sx('narrow', styles.page)}>
            <div {...sx(null, styles.head)}>
              <span {...sx(null, styles.icon)}>
                <Icon name="plug" />
              </span>
              <h1 {...sx(null, styles.title)}>{`${r().client} wants to use your RepLedger`}</h1>
              <p class="intg-lead">
                {`After you say yes, it goes back to ${r().redirectHost}. Only say yes if you just started this there.`}
              </p>
              <Show when={r().loopback}>
                <p class="intg-problem" role="note">
                  This goes back to a program on this computer, not to a website. Only allow it if you started it there
                  yourself just now.
                </p>
              </Show>
            </div>
            <ScopeSection
              scopes={scopes() ?? {}}
              onChange={(cat, level) => {
                setScopes((s) => ({ ...s, [cat]: level }))
                setProblem(null)
              }}
            />
            <Section footer="It shows up under Settings → API tokens, where you can revoke it any time.">
              <EndsRow value={days()} onChange={(d) => setDays(d)} />
            </Section>
            <Show when={problem()}>
              {(p) => (
                <div class="intg-problem" role="alert">
                  {p()}
                </div>
              )}
            </Show>
            <div class="intg-btns">
              <Button variant="primary" icon="check" disabled={busy()} onClick={() => void answer(true)}>
                Allow
              </Button>
              <Button disabled={busy()} onClick={() => void answer(false)}>
                Not now
              </Button>
            </div>
          </div>
        )}
      </Match>
    </Switch>
  )
}
