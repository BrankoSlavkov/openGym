/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import type { AdminCoachAuth } from '../../generated/models/index.ts'
import { Button } from '../../components/ui.solid.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import { credentialHint, credentialLabel, rel } from './coach-text.ts'
import type { CoachAdmin, CoachProvider, StepSlot } from './types.ts'
import Step from './Step.solid.tsx'
import CredentialPill from './CredentialPill.solid.tsx'
import ProviderHint from './ProviderHint.solid.tsx'
import SetupTokenRisk from './SetupTokenRisk.solid.tsx'
import ChatGptSignIn from './ChatGptSignIn.solid.tsx'
import ApiKeySheet from './ApiKeySheet.solid.tsx'
import SetupTokenSheet from './SetupTokenSheet.solid.tsx'

interface CredentialStepProps extends StepSlot {
  done: boolean
  d: CoachAdmin
  meta: CoachProvider
  authState: AdminCoachAuth['state'] | undefined
  busy: boolean
  load: () => Promise<void>
  disconnect: () => Promise<void>
}
// The credential step: the key, token or sign-in the provider needs, and removing it again.
export default function CredentialStep(props: CredentialStepProps) {
  return (
    <Step
      n={props.n}
      title="Credential"
      hint={credentialHint(props.d.auth, props.meta)}
      done={props.done}
      open={props.open}
      stepKey={props.stepKey}
    >
      <div class="row" style={{ gap: '8px', 'flex-wrap': 'wrap', 'margin-bottom': '8px' }}>
        <CredentialPill auth={props.d.auth} />
      </div>
      {props.authState === 'connected' ? (
        <>
          <div {...sx(null, adm.hint)}>
            Connected{props.d.auth?.account ? ' as ' + props.d.auth.account : ''} via{' '}
            {credentialLabel(props.d.auth?.type)}
            {props.d.auth?.connectedAt ? ' · added ' + rel(props.d.auth.connectedAt) : ''}. The key is stored encrypted
            and is never shown again.
          </div>
          <div {...sx(null, adm.actions)}>
            <Show when={props.meta.apiKey}>
              <Button
                {...sx(null, adm.actionBtn)}
                size="sm"
                variant="tinted"
                icon="lock"
                disabled={props.busy}
                onClick={() =>
                  openSolidSheet((close) => (
                    <ApiKeySheet
                      close={close}
                      onDone={props.load}
                      label={props.meta.label}
                      placeholder={props.meta.keyPlaceholder}
                      optional={props.meta.keyOptional}
                    />
                  ))
                }
              >
                Replace key
              </Button>
            </Show>
            {/* The key is encrypted at rest and never shown again, so this is the one action on the
                card that cannot be walked back. Every other irreversible action in the app asks first;
                until 2026-09-22 this one did not. */}
            <Button
              {...sx(null, adm.actionBtn)}
              size="sm"
              variant="danger"
              disabled={props.busy}
              onClick={() =>
                confirmSheet({
                  title: 'Remove this credential?',
                  message:
                    'The Coach stops working for everyone on this instance until a new key is added. The stored key cannot be recovered.',
                  confirmText: 'Remove',
                  danger: true,
                  onConfirm: props.disconnect,
                })
              }
            >
              Remove
            </Button>
          </div>
        </>
      ) : (
        <>
          <Show when={props.authState === 'unreadable'}>
            <div {...sx(null, adm.hint)} style={{ color: 'var(--red)' }}>
              The stored credential can't be decrypted. This usually means <code {...sx(null, adm.code)}>./data</code>{' '}
              was restored without its <code {...sx(null, adm.code)}>secret</code> file. Add the key again to fix it.
            </div>
          </Show>
          <Show when={props.authState === 'optional'}>
            <div {...sx(null, adm.hint)}>
              This endpoint works without a key. Add one only if your server asks for it (OpenRouter does; a model on
              your own network usually does not).
            </div>
          </Show>
          <Show when={props.authState === 'none' && props.meta.signIn !== 'chatgpt'}>
            <div {...sx(null, adm.hint)}>
              {props.meta.setupToken
                ? 'Paste either a Claude Code setup token (your subscription) or an Anthropic API key (pay per use).'
                : "Paste an API key from the provider's console. It is stored encrypted on this server and sent to the provider only while a job runs."}
            </div>
          </Show>
          <Show when={props.authState === 'none' && props.meta.setupToken}>
            <SetupTokenRisk />
          </Show>
          <Show when={props.authState === 'none'}>
            <ProviderHint id={props.d.provider} />
          </Show>
          <div {...sx(null, adm.actions)}>
            <Show when={props.meta.signIn === 'chatgpt'}>
              <ChatGptSignIn onDone={props.load} />
            </Show>
            <Show when={props.meta.signIn === 'pkce'}>
              <Button
                {...sx(null, adm.actionBtn)}
                size="sm"
                variant="primary"
                icon="person"
                disabled={props.busy}
                onClick={() =>
                  import('../../lib/openrouter-signin.ts').then((m) => m.startWebSignIn({ back: '#/admin' }))
                }
              >
                Sign in with OpenRouter
              </Button>
            </Show>
            <Show when={props.meta.setupToken}>
              <Button
                {...sx(null, adm.actionBtn)}
                size="sm"
                variant="primary"
                icon="key"
                disabled={props.busy}
                onClick={() =>
                  openSolidSheet((close) => (
                    <SetupTokenSheet close={close} onDone={props.load} label={props.meta.label} />
                  ))
                }
              >
                Add Claude Code token
              </Button>
            </Show>
            <Show when={props.meta.apiKey}>
              <Button
                {...sx(null, adm.actionBtn)}
                size="sm"
                variant={props.meta.setupToken || props.meta.signIn ? undefined : 'primary'}
                icon="lock"
                disabled={props.busy}
                onClick={() =>
                  openSolidSheet((close) => (
                    <ApiKeySheet
                      close={close}
                      onDone={props.load}
                      label={props.meta.label}
                      placeholder={props.meta.keyPlaceholder}
                      optional={props.meta.keyOptional}
                    />
                  ))
                }
              >
                {props.meta.keyOptional ? 'Add API key (optional)' : 'Add API key'}
              </Button>
            </Show>
            <Show when={props.meta.keyUrl}>
              <Button
                {...sx(null, adm.actionBtn)}
                size="sm"
                variant="tinted"
                icon="link"
                onClick={() => window.open(props.meta.keyUrl, '_blank', 'noopener')}
              >
                Get a key
              </Button>
            </Show>
          </div>
          <Show when={props.meta.signIn === 'pkce'}>
            <div {...sx(null, adm.hint)} style={{ margin: '6px 0 0' }}>
              OpenRouter's own sign-in (OAuth PKCE): you approve RepLedger on openrouter.ai and it hands back a key of
              your own, billed to your OpenRouter credits. One key for Claude, GPT, Gemini and the rest.
            </div>
          </Show>
        </>
      )}
    </Step>
  )
}
