import type { AdminCoachAuth } from '../../generated/models/index.ts'
import { useUI } from '../../store/useUI.ts'
import { Button } from '../../components/ui.tsx'
import { confirmSheet } from '../../sheets.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import { credentialHint, credentialLabel, rel } from './coach-text.ts'
import type { CoachAdmin, CoachProvider, StepSlot } from './types.ts'
import Step from './Step.tsx'
import CredentialPill from './CredentialPill.tsx'
import ProviderHint from './ProviderHint.tsx'
import SetupTokenRisk from './SetupTokenRisk.tsx'
import ChatGptSignIn from './ChatGptSignIn.tsx'
import ApiKeySheet from './ApiKeySheet.tsx'
import SetupTokenSheet from './SetupTokenSheet.tsx'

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
export default function CredentialStep({
  n,
  open,
  stepKey,
  done,
  d,
  meta,
  authState,
  busy,
  load,
  disconnect,
}: CredentialStepProps) {
  const openSheet = useUI((s) => s.openSheet)
  return (
    <Step n={n} title="Credential" hint={credentialHint(d.auth, meta)} done={done} open={open} stepKey={stepKey}>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <CredentialPill auth={d.auth} />
      </div>
      {authState === 'connected' ? (
        <>
          <div {...sx(null, adm.hint)}>
            Connected{d.auth?.account ? ' as ' + d.auth.account : ''} via {credentialLabel(d.auth?.type)}
            {d.auth?.connectedAt ? ' · added ' + rel(d.auth.connectedAt) : ''}. The key is stored encrypted and is never
            shown again.
          </div>
          <div {...sx(null, adm.actions)}>
            {meta.apiKey && (
              <Button
                {...sx(null, adm.actionBtn)}
                size="sm"
                variant="tinted"
                icon="lock"
                disabled={busy}
                onClick={() =>
                  openSheet((close) => (
                    <ApiKeySheet
                      close={close}
                      onDone={load}
                      label={meta.label}
                      placeholder={meta.keyPlaceholder}
                      optional={meta.keyOptional}
                    />
                  ))
                }
              >
                Replace key
              </Button>
            )}
            {/* The key is encrypted at rest and never shown again, so this is the one action on the
                card that cannot be walked back. Every other irreversible action in the app asks first;
                until 2026-09-22 this one did not. */}
            <Button
              {...sx(null, adm.actionBtn)}
              size="sm"
              variant="danger"
              disabled={busy}
              onClick={() =>
                confirmSheet({
                  title: 'Remove this credential?',
                  message:
                    'The Coach stops working for everyone on this instance until a new key is added. The stored key cannot be recovered.',
                  confirmText: 'Remove',
                  danger: true,
                  onConfirm: disconnect,
                })
              }
            >
              Remove
            </Button>
          </div>
        </>
      ) : (
        <>
          {authState === 'unreadable' && (
            <div {...sx(null, adm.hint)} style={{ color: 'var(--red)' }}>
              The stored credential can't be decrypted. This usually means <code {...sx(null, adm.code)}>./data</code>{' '}
              was restored without its <code {...sx(null, adm.code)}>secret</code> file. Add the key again to fix it.
            </div>
          )}
          {authState === 'optional' && (
            <div {...sx(null, adm.hint)}>
              This endpoint works without a key. Add one only if your server asks for it (OpenRouter does; a model on
              your own network usually does not).
            </div>
          )}
          {authState === 'none' && meta.signIn !== 'chatgpt' && (
            <div {...sx(null, adm.hint)}>
              {meta.setupToken
                ? 'Paste either a Claude Code setup token (your subscription) or an Anthropic API key (pay per use).'
                : "Paste an API key from the provider's console. It is stored encrypted on this server and sent to the provider only while a job runs."}
            </div>
          )}
          {authState === 'none' && meta.setupToken && <SetupTokenRisk />}
          {authState === 'none' && <ProviderHint id={d.provider} />}
          <div {...sx(null, adm.actions)}>
            {meta.signIn === 'chatgpt' && <ChatGptSignIn onDone={load} />}
            {meta.signIn === 'pkce' && (
              <Button
                {...sx(null, adm.actionBtn)}
                size="sm"
                variant="primary"
                icon="person"
                disabled={busy}
                onClick={() =>
                  import('../../lib/openrouter-signin.ts').then((m) => m.startWebSignIn({ back: '#/admin' }))
                }
              >
                Sign in with OpenRouter
              </Button>
            )}
            {meta.setupToken && (
              <Button
                {...sx(null, adm.actionBtn)}
                size="sm"
                variant="primary"
                icon="key"
                disabled={busy}
                onClick={() => openSheet((close) => <SetupTokenSheet close={close} onDone={load} label={meta.label} />)}
              >
                Add Claude Code token
              </Button>
            )}
            {meta.apiKey && (
              <Button
                {...sx(null, adm.actionBtn)}
                size="sm"
                variant={meta.setupToken || meta.signIn ? undefined : 'primary'}
                icon="lock"
                disabled={busy}
                onClick={() =>
                  openSheet((close) => (
                    <ApiKeySheet
                      close={close}
                      onDone={load}
                      label={meta.label}
                      placeholder={meta.keyPlaceholder}
                      optional={meta.keyOptional}
                    />
                  ))
                }
              >
                {meta.keyOptional ? 'Add API key (optional)' : 'Add API key'}
              </Button>
            )}
            {meta.keyUrl && (
              <Button
                {...sx(null, adm.actionBtn)}
                size="sm"
                variant="tinted"
                icon="link"
                onClick={() => window.open(meta.keyUrl, '_blank', 'noopener')}
              >
                Get a key
              </Button>
            )}
          </div>
          {meta.signIn === 'pkce' && (
            <div {...sx(null, adm.hint)} style={{ margin: '6px 0 0' }}>
              OpenRouter's own sign-in (OAuth PKCE): you approve openGym on openrouter.ai and it hands back a key of
              your own, billed to your OpenRouter credits. One key for Claude, GPT, Gemini and the rest.
            </div>
          )}
        </>
      )}
    </Step>
  )
}
