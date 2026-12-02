/** @jsxImportSource @solidjs/web */
// The new-token sheet (Settings → API tokens): a name, what it may do and for how long, then the
// token itself, shown this once.
import { createSignal, Show, untrack } from 'solid-js'
import type { TokenScopes, TokensCreate200 } from '../../generated/models/index.ts'
import { useUI } from '../../store/useUI.ts'
import { copyText } from '../../lib/clipboard.ts'
import { errText, seesNothing } from '../../lib/api-tokens-core.ts'
import { createToken } from '../../data/index.solid.ts'
import { Section, Button, TextField } from '../../components/ui.solid.ts'
import ScopeSection from './ScopeSection.solid.tsx'
import EndsRow from './EndsRow.solid.tsx'

export default function NewToken(props: {
  close: () => void
  defaultDays: number
  onMade: (data: TokensCreate200) => void
}) {
  const [name, setName] = createSignal('')
  const [scopes, setScopes] = createSignal<Required<TokenScopes>>({
    workouts: 'view',
    plans: 'view',
    bodyweight: 'off',
    measurements: 'off',
    notes: 'off',
  })
  const [days, setDays] = createSignal(untrack(() => props.defaultDays))
  const [busy, setBusy] = createSignal(false)
  const [problem, setProblem] = createSignal<string | null>(null)
  const [token, setToken] = createSignal<string | null | undefined>(null)
  const make = async () => {
    if (seesNothing(scopes())) {
      setProblem('Pick at least one thing it may see.')
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const d = await createToken({ name: name().trim() || 'API token', scopes: scopes(), days: days() })
      setToken(d.token)
      props.onMade(d)
    } catch (e) {
      setProblem(errText(e))
    }
    setBusy(false)
  }
  return (
    <Show
      when={token()}
      fallback={
        <>
          <h3>New token</h3>
          <div class="intg-field">
            <label class="intg-label" for="tok-name">
              Name
            </label>
            <TextField
              id="tok-name"
              name="token-name"
              autocomplete="off"
              placeholder="For example: Claude"
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
              maxlength={40}
            />
          </div>
          <ScopeSection
            scopes={scopes()}
            onChange={(cat, level) => {
              setScopes((s) => ({ ...s, [cat]: level }))
              setProblem(null)
            }}
          />
          <Section>
            <EndsRow value={days()} onChange={(d) => setDays(d)} />
          </Section>
          <Show when={problem()}>
            {(p) => (
              <div class="intg-problem" role="alert">
                {p()}
              </div>
            )}
          </Show>
          <Button variant="primary" disabled={busy()} onClick={() => void make()}>
            {busy() ? 'Making…' : 'Make token'}
          </Button>
        </>
      }
    >
      {(t) => (
        <>
          <h3>Your new token</h3>
          <p class="intg-lead">Copy it now: this is the only time RepLedger shows it. Treat it like a password.</p>
          <div class="intg-secret" role="group" aria-label="Your new token" translate="no">
            {t()}
          </div>
          <div class="intg-btns">
            <Button
              variant="tinted"
              icon="copy"
              onClick={() => void copyText(t()).then((ok) => ok && useUI.getState().toast('Copied'))}
            >
              Copy
            </Button>
            <Button variant="primary" onClick={() => props.close()}>
              Done
            </Button>
          </div>
        </>
      )}
    </Show>
  )
}
