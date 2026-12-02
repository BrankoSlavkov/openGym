// The Coach card's plain helpers: time labels, the extra-headers text, and the words for
// credentials and failures. No React here.
import { errorInfo } from '../../lib/error-info.ts'
import type { AdminCoachAuth } from '../../generated/models/index.ts'
import type { CoachProvider } from './types.ts'

export const rel = (ts: string | number | null | undefined) => {
  if (!ts) return 'never'
  const s = Math.max(0, (Date.now() - new Date(ts).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return Math.floor(s / 60) + ' min ago'
  if (s < 86400) return Math.floor(s / 3600) + ' h ago'
  return Math.floor(s / 86400) + ' d ago'
}

// Extra static headers for the endpoint, one `Name: value` per line — e.g. a gateway's
// routing/session header (opencode Go's `x-opencode-session`). Parsed client-side so a
// typo reads as a message on the card, not a 400 the admin has to decode. Empty clears.
export const headersToText = (h: unknown) =>
  h && typeof h === 'object'
    ? Object.entries(h)
        .map(([k, v]) => `${k}: ${String(v as string | number | boolean | null | undefined)}`)
        .join('\n')
    : ''
export function parseHeadersText(
  text: string | null | undefined,
): { headers: Record<string, string> | null; error?: undefined } | { error: string; headers?: undefined } {
  const lines = String(text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (!lines.length) return { headers: null }
  const out: Record<string, string> = {}
  for (const line of lines) {
    const i = line.indexOf(':')
    if (i < 1) return { error: `not a Name: value line: ${line.slice(0, 40)}` }
    const name = line.slice(0, i).trim()
    const value = line.slice(i + 1).trim()
    if (!name || !value) return { error: `not a Name: value line: ${line.slice(0, 40)}` }
    out[name] = value
  }
  return { headers: out }
}

// Which chips go under which heading. Runtime-backed providers are the ones that need the
// bigger `coach` image; the fixture exists so the whole loop can be walked without any account.
export const RUNTIME_IDS = ['claude', 'codex']
export const TESTING_IDS = ['fixture']
export const message = (e: unknown) => errorInfo(e).message ?? ''

export const credentialHint = (auth: AdminCoachAuth | undefined, meta: CoachProvider) => {
  const s = auth?.state
  if (s === 'connected') return 'Connected' + (auth?.account ? ' as ' + auth.account : '')
  if (s === 'not-required') return 'Not needed'
  if (s === 'optional') return 'Optional for this endpoint'
  if (s === 'unreadable') return "Stored key can't be read. Add it again"
  return meta.signIn === 'chatgpt' ? 'Sign-in needed' : meta.setupToken ? 'Token or API key needed' : 'API key needed'
}

export const CREDENTIAL_LABEL: Record<string, string> = {
  'cli-token': 'Claude Code setup token',
  'chatgpt-cli': 'ChatGPT CLI login',
  oauth: 'sign-in',
  apikey: 'API key',
}
export const credentialLabel = (type: string | null | undefined) => (type && CREDENTIAL_LABEL[type]) || 'credential'

// The failure classes jobs.js emits, in words an operator can act on.
export const FAILURE_TITLE: Record<string, string> = {
  timeout: 'The provider took longer than the job budget (COACH_JOB_TIMEOUT_MS, default 10 minutes)',
  missing: 'The provider runtime or key is missing',
  auth: 'The provider rejected the credential',
  // The four ways a provider call fails that used to be one line, "The provider returned an
  // error", on this card and in the chat. Each has its own fix; naming it is the point.
  quota: 'The provider is out of quota, or rate limiting this instance',
  schema: 'The provider would not serve the request shape we send (try another model)',
  outage: 'The provider was having an outage (5xx after its own retries)',
  cutoff: 'The connection dropped while the model was thinking or answering (a NAT, proxy or CDN idle limit)',
  unreachable: 'The provider could not be reached at all (network, DNS or the endpoint)',
  provider: 'The provider returned an error',
  unusable: 'The model answered, but not in a shape the app could use',
  restart: 'The server restarted while a job was running',
  nostate: "The user's training data could not be read",
  off: 'The Coach was off when the job ran',
  toolarge: "The user's training data made a request too large to send, so no provider was called",
  internal: 'Something went wrong on the server',
}
export const failureTitle = (cls: string | null | undefined) => (cls && FAILURE_TITLE[cls]) || cls || 'Failed'

// The setup token stays on offer (owner decision, sub-connect-146), with the risk said plainly
// where it is pasted: Anthropic's terms allow it in Claude Code only
// (code.claude.com/docs/en/agent-sdk/overview, "Authentication").
export const SETUP_TOKEN_RISK =
  "Anthropic's terms only allow this token in Claude Code; using it here can get your Claude account limited. An API key, or RepLedger as a connector inside Claude (Use your subscription), is the safe way."
