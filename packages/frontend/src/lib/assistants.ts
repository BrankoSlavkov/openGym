// "Use your subscription" (views/Assistants.jsx, sub-connect-146): openGym as a connector inside
// the assistant apps people already pay for. Not a sign-in to their subscription: Anthropic's
// terms forbid third-party apps from using claude.ai logins, and OpenAI's plan sharing is for
// approved apps. What every one of them does allow is adding a remote MCP server, so the
// assistant comes to openGym (docs/MCP_REMOTE.md), signs in with openGym's own OAuth
// (api/oauth.js) and gets a scoped token the person picks on the consent screen.
//
// The pure half of the screen: the three assistants with their steps and plans, which of the
// profile's tokens are connectors, and whether this server can be reached from the internet at all.
import type { ApiToken } from '../generated/models/index.ts'

export const SELF_HOSTING_DOCS = 'https://github.com/DuarteSantos8/openGym/blob/main/docs/SELF_HOSTING.md'
export const MCP_REMOTE_DOCS = 'https://github.com/DuarteSantos8/openGym/blob/main/docs/MCP_REMOTE.md'

// Where each app adds a connector, as its makers document it (checked 2026-11-08):
//   Claude   claude.com/docs/connectors/custom/add-unlisted: Customize > Connectors, Free (one
//            custom connector), Pro, Max, Ultra, Team and Enterprise (an Owner adds it there)
//   ChatGPT  developers.openai.com/apps-sdk/deploy/connect-chatgpt: Plugins, +, Add custom MCP
//            server; account and workspace policies decide who may, on the web
//   Gemini   Settings & help, Connected apps, Add a custom app: reported since mid-2026, personal
//            Google accounts on some Google AI plans only, so "where available"
export const ASSISTANTS = [
  {
    id: 'claude',
    name: 'Claude',
    tint: 'var(--orange)',
    settingsUrl: 'https://claude.ai/customize/connectors',
    plan: () =>
      'Any Claude plan. Free has room for one custom connector; on Team and Enterprise an Owner adds it first.',
    steps: () => [
      'Open Claude’s connector settings and choose Add custom connector.',
      'Name it RepLedger and paste the server address. Leave the OAuth fields empty.',
      'Press Connect. RepLedger asks what Claude may see and change, you say Allow.',
    ],
    tryIt: () => 'Ask Claude: “Look at my last month in RepLedger and plan my next week.”',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    tint: 'var(--green)',
    settingsUrl: 'https://chatgpt.com/plugins',
    plan: () =>
      'A paid ChatGPT plan, on the web. Business and Enterprise workspaces decide whether members may add their own.',
    steps: () => [
      'Open ChatGPT’s plugins, press the plus and choose Add custom MCP server.',
      'Name it RepLedger, paste the server address and pick OAuth.',
      'Sign in when ChatGPT sends you to RepLedger, choose what it may use, then Allow.',
    ],
    tryIt: () => 'Ask ChatGPT: “Using RepLedger, how did my bench press go this month?”',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    tint: 'var(--blue)',
    limited: true,
    settingsUrl: 'https://gemini.google.com/',
    plan: () =>
      'Only some Google AI plans, personal accounts and countries so far. If you can’t find custom apps, it hasn’t reached you yet.',
    steps: () => [
      'In the Gemini web app open Settings & help, then Connected apps.',
      'Choose Add a custom app and paste the server address.',
      'Sign in to RepLedger when Gemini asks, pick what it may use and Allow.',
    ],
    tryIt: () => 'Ask Gemini: “Make me a 3-day routine in RepLedger with what I already train.”',
  },
]
export const assistantById = (id?: string | null | undefined) => ASSISTANTS.find((a) => a.id === id) || null

export type ConnectorToken = ApiToken & { connector: NonNullable<ApiToken['connector']> }

/** The profile's tokens that an assistant's connector sign-in made, newest use first. */
export function connectorsOf(tokens?: readonly (ApiToken | null | undefined)[] | null | undefined): ConnectorToken[] {
  return (tokens || [])
    .filter((tok): tok is ConnectorToken => !!tok?.connector)
    .sort((a, b) => (b.used || b.created || 0) - (a.used || a.created || 0))
}
/** The connection an assistant has, or null: used beats made-but-never-used. */
export function connectionOf(tokens: Parameters<typeof connectorsOf>[0], id: string) {
  const mine = connectorsOf(tokens).filter((tok) => tok.connector.assistant === id)
  return mine.find((tok) => tok.used) || mine[0] || null
}

/**
 * Whether an assistant on the internet can reach this address at all. Claude's and ChatGPT's
 * servers call the connector from their own cloud: a LAN address or plain http never answers them.
 * 'public' | 'http' | 'local'
 */
export function reachability(address: string) {
  let u
  try {
    u = new URL(address)
  } catch {
    return 'local'
  }
  const h = u.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  const local =
    h === 'localhost' ||
    h.endsWith('.local') ||
    h.endsWith('.lan') ||
    h.endsWith('.home.arpa') ||
    h.endsWith('.internal') ||
    /^(10|127)\./.test(h) ||
    h.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h) ||
    /^(fc|fd|fe80)/.test(h) ||
    h === '::1' ||
    (!h.includes('.') && !h.includes(':'))
  if (local) return 'local'
  return u.protocol === 'https:' ? 'public' : 'http'
}
