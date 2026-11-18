import type { TokenScopes } from '../generated/models/index.ts'
import { useEffect, useState } from 'react'
import { useParams, useNavigate } from '../router/hooks.tsx'
import { api } from '../lib/api.ts'
import { TOKEN_CATEGORIES, TOKEN_DAYS } from '../lib/api-tokens.ts'
import { categoryLabel, levelLabel } from '../lib/sharing-api.ts'
import { ICON, TINT } from './ApiTokens.tsx'
import Icon from '../components/Icon.tsx'
import { Section, SelectRow, Button } from '../components/ui.tsx'
import * as stylex from '@stylexjs/stylex'
import { sx } from '../lib/sx.ts'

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

/* The consent screen of the MCP connector's sign-in (api/oauth.js, docs/MCP_REMOTE.md): Claude,
   ChatGPT or another assistant sent the browser here. It says who is asking and where the answer
   goes, lets the person pick what it may see and change, and only then makes the token. */
interface ConnectorRequest {
  client: string
  redirectHost: string
  loopback: boolean
  scopes?: TokenScopes | null
}

export default function Connect() {
  const { id } = useParams()
  const nav = useNavigate()
  const [req, setReq] = useState<ConnectorRequest | null>(null)
  const [gone, setGone] = useState(false)
  const [scopes, setScopes] = useState<TokenScopes | null>(null)
  const [days, setDays] = useState(90)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    api<ConnectorRequest>('/api/oauth/request?id=' + encodeURIComponent(id || ''))
      .then((r) => {
        setReq(r)
        // What the assistant asked for, else enough to read the training and plan it.
        const asked = r.scopes && Object.values(r.scopes).some((v) => v !== 'off') ? r.scopes : null
        setScopes(asked ?? { workouts: 'view', plans: 'apply', bodyweight: 'view', measurements: 'off', notes: 'off' })
      })
      .catch(() => setGone(true))
  }, [id])

  const answer = async (yes: boolean) => {
    if (yes && TOKEN_CATEGORIES.every((c) => scopes?.[c.id] === 'off')) {
      setProblem('Pick at least one thing it may see.')
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const r = await api<{ redirect: string }>(yes ? '/api/oauth/approve' : '/api/oauth/deny', {
        method: 'POST',
        body: JSON.stringify(yes ? { id, scopes, days } : { id }),
      })
      window.location.assign(r.redirect)
    } catch (e) {
      setProblem((e instanceof Error && e.message) || 'Something went wrong')
      setBusy(false)
    }
  }

  if (gone)
    return (
      <div {...sx('narrow', styles.page)}>
        <h1>This sign-in has expired</h1>
        <p className="intg-lead">Start it again from the assistant. It only waits ten minutes.</p>
        <Button onClick={() => nav('/home')}>Back to openGym</Button>
      </div>
    )
  if (!req || !scopes)
    return (
      <div {...sx('narrow', styles.page)}>
        <p className="intg-lead">Loading…</p>
      </div>
    )

  return (
    <div {...sx('narrow', styles.page)}>
      <div {...stylex.props(styles.head)}>
        <span {...stylex.props(styles.icon)}>
          <Icon name="plug" />
        </span>
        <h1 {...stylex.props(styles.title)}>{`${req.client} wants to use your openGym`}</h1>
        <p className="intg-lead">
          {`After you say yes, it goes back to ${req.redirectHost}. Only say yes if you just started this there.`}
        </p>
        {req.loopback && (
          <p className="intg-problem" role="note">
            This goes back to a program on this computer, not to a website. Only allow it if you started it there
            yourself just now.
          </p>
        )}
      </div>
      <Section title="It can" footer="See reads. Change directly also writes, over the exact version it read.">
        {TOKEN_CATEGORIES.map((c) => {
          const opts = c.max === 'apply' ? (['off', 'view', 'apply'] as const) : (['off', 'view'] as const)
          return (
            <SelectRow
              key={c.id}
              icon={ICON[c.id]}
              iconTint={TINT[c.id]}
              title={categoryLabel(c.id)}
              value={scopes[c.id] ?? null}
              options={opts.map((lv) => ({ value: lv, label: levelLabel(lv) }))}
              onChange={(v) => {
                setScopes((s) => ({ ...s, [c.id]: v }))
                setProblem(null)
              }}
            />
          )
        })}
      </Section>
      <Section footer="It shows up under Settings → API tokens, where you can revoke it any time.">
        <SelectRow
          icon="clock"
          iconTint="var(--grey)"
          title="Ends"
          value={days}
          options={TOKEN_DAYS.map((d) => ({
            value: d,
            label: d === 365 ? 'After a year' : d ? `After ${d} days` : 'When you revoke it',
          }))}
          onChange={setDays}
        />
      </Section>
      {problem && (
        <div className="intg-problem" role="alert">
          {problem}
        </div>
      )}
      <div className="intg-btns">
        <Button variant="primary" icon="check" disabled={busy} onClick={() => answer(true)}>
          Allow
        </Button>
        <Button disabled={busy} onClick={() => answer(false)}>
          Not now
        </Button>
      </div>
    </div>
  )
}
