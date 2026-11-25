import type { FocusEvent } from 'react'
import * as stylex from '@stylexjs/stylex'
import Icon from '../../components/Icon.tsx'
import { Switch, TextField } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { CapKey, CoachAdmin, CoachProvider, Patch } from './types.ts'

interface AdvancedFoldProps {
  d: CoachAdmin
  meta: CoachProvider
  busy: boolean
  patch: Patch
  capBlur: (key: CapKey) => (e: FocusEvent<HTMLInputElement>) => void
}
// Everything an owner rarely needs: limits, sharing, web research, the routines library, who pays, isolation.
export default function AdvancedFold({ d, meta, busy, patch, capBlur }: AdvancedFoldProps) {
  return (
    <details {...sx(null, adm.fold, stylex.defaultMarker())}>
      <summary {...sx(null, adm.foldSummary)}>
        Advanced <Icon name="chevronRight" {...sx(null, adm.chev)} />
      </summary>
      <div {...sx(null, adm.foldBody)}>
        <div {...sx(null, adm.groupTitle)}>Limits</div>
        <div {...sx(null, adm.hint)}>
          How many Coach runs are allowed per day. Every run is one request on the provider account above. 0 means no
          limit.
        </div>
        <div {...sx(null, adm.kv)}>
          <span {...sx(null, adm.key)}>Per user, per day</span>
          <span {...sx(null, adm.value)}>
            <input
              {...sx('num', adm.kvInput)}
              type="number"
              min="0"
              max="200"
              defaultValue={d.caps.perProfileDaily}
              disabled={busy}
              onBlur={capBlur('perProfileDaily')}
            />
          </span>
        </div>
        <div {...sx(null, adm.kv)}>
          <span {...sx(null, adm.key)}>Whole instance, per day</span>
          <span {...sx(null, adm.value)}>
            <input
              {...sx('num', adm.kvInput)}
              type="number"
              min="0"
              max="5000"
              defaultValue={d.caps.instanceDaily}
              disabled={busy}
              onBlur={capBlur('instanceDaily')}
            />
          </span>
        </div>
        <div {...sx(null, adm.hint)} style={{ marginTop: 10 }}>
          How long a chat message, refinement or review note can be. The chat composer and the server both enforce this.
        </div>
        <div {...sx(null, adm.kv)}>
          <span {...sx(null, adm.key)}>Max message length</span>
          <span {...sx(null, adm.value)}>
            <input
              {...sx('num', adm.kvInput)}
              type="number"
              min="200"
              max="4000"
              defaultValue={d.maxMessageLen}
              disabled={busy}
              onBlur={(e) => +e.target.value !== d.maxMessageLen && patch({ maxMessageLen: +e.target.value })}
            />
          </span>
        </div>
        <div {...sx(null, adm.hint)} style={{ marginTop: 10 }}>
          The ceiling on a single provider answer. Reasoning models — DeepSeek-style endpoints, or a "thinking"
          Gemini/OpenAI model — count their hidden reasoning against it, so a plan can fail with "the answer was cut off
          at the output limit" even though the plan itself is short. Raise it if that happens; keep it within the
          model's own output limit.
        </div>
        <div {...sx(null, adm.kv)}>
          <span {...sx(null, adm.key)}>Max output tokens</span>
          <span {...sx(null, adm.value)}>
            <input
              {...sx('num', adm.kvInput)}
              type="number"
              min="1024"
              max="65536"
              defaultValue={d.maxOutputTokens}
              disabled={busy}
              onBlur={(e) => +e.target.value !== d.maxOutputTokens && patch({ maxOutputTokens: +e.target.value })}
            />
          </span>
        </div>

        <div {...sx(null, adm.groupTitle)} style={{ marginTop: 14 }}>
          Compare with others
        </div>
        <div className="row between" style={{ gap: 12, alignItems: 'flex-start' }}>
          <div {...sx(null, adm.hint)} style={{ margin: 0 }}>
            <b>Let people compare with each other.</b> Anonymous medians (estimated 1RM, sessions per week) across
            profiles that opt in; at least three must share before anyone sees a number. Each person switches themselves
            on in the Coach chat, and sees nothing unless they do.
          </div>
          <Switch checked={!!d.community} disabled={busy} onChange={(v) => patch({ community: v })} />
        </div>

        <div {...sx(null, adm.groupTitle)} style={{ marginTop: 14 }}>
          Web research
        </div>
        <div className="row between" style={{ gap: 12, alignItems: 'flex-start' }}>
          <div {...sx(null, adm.hint)} style={{ margin: 0 }}>
            <b>Let the Coach search the web for chat questions.</b> Uses the provider's own search tool (Anthropic web
            search, OpenAI web search, Google Search grounding, OpenRouter's web plugin), which most providers bill per
            search on top of tokens. Each person also switches it on for themselves, and the chat shows the pages it
            used.{meta.web === false ? ' The current provider has no search tool.' : ''}
          </div>
          <Switch checked={!!d.web} disabled={busy} onChange={(v) => patch({ web: v })} />
        </div>

        <div {...sx(null, adm.groupTitle)} style={{ marginTop: 14 }}>
          Routines library
        </div>
        <div {...sx(null, adm.hint)}>
          Where the app looks for community routines the Coach can suggest, next to the built-in starter plans
          (docs/ROUTINES_LIBRARY.md). Empty is opengym.ch's; <code {...sx(null, adm.code)}>off</code> keeps to the
          built-in ones. The app fetches it, not this server.
        </div>
        <TextField
          key={d.routinesUrl || ''}
          defaultValue={d.routinesUrl || ''}
          placeholder="https://opengym.ch/routines/index.json"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          onBlur={(e) => e.target.value !== (d.routinesUrl || '') && patch({ routinesUrl: e.target.value })}
        />

        <div {...sx(null, adm.groupTitle)} style={{ marginTop: 14 }}>
          Whose account pays
        </div>
        <div {...sx(null, adm.hint)}>
          {d.authMode === 'profile'
            ? 'Each profile signs in with their own account.'
            : d.auth?.type === 'apikey' || meta.http
              ? 'One API key for the whole instance: every profile may use the Coach with it, and the daily limits above are what bound the spend.'
              : d.boundUid
                ? "One personal account, already in use by one profile. Every other profile is refused, so nobody spends somebody else's subscription."
                : 'One personal account. The first profile to use it becomes the only one allowed to; every other profile is then refused. Paste an API key instead if the whole instance should have the Coach.'}
        </div>

        <div {...sx(null, adm.groupTitle)} style={{ marginTop: 14 }}>
          Isolation
        </div>
        <div {...sx(null, adm.hint)}>
          {d.unprivileged && !d.unprivileged.ok ? (
            <span style={{ color: 'var(--red)' }}>
              Jobs are blocked: {d.unprivileged.why}. Nothing runs until this is fixed.
            </span>
          ) : d.unprivileged?.dropped ? (
            'Jobs run as a separate unprivileged user that cannot read your data directory or secrets.'
          ) : d.unprivileged?.why?.includes('no child process') ? (
            'Not needed for this provider. It makes an HTTPS request and starts no program on this server.'
          ) : (
            "Jobs run with the server's own user on this host (no separate user to drop to)."
          )}
        </div>
      </div>
    </details>
  )
}
