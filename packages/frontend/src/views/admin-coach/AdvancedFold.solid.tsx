/** @jsxImportSource @solidjs/web */
import { For } from 'solid-js'
import * as stylex from '@stylexjs/stylex'
import Icon from '../../components/Icon.solid.tsx'
import { Switch, TextField } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { CapKey, CoachAdmin, CoachProvider, Patch } from './types.ts'

interface AdvancedFoldProps {
  d: CoachAdmin
  meta: CoachProvider
  busy: boolean
  patch: Patch
  capBlur: (key: CapKey) => (e: FocusEvent & { currentTarget: HTMLInputElement }) => void
}
// Everything an owner rarely needs: limits, sharing, web research, the routines library, who pays, isolation.
export default function AdvancedFold(props: AdvancedFoldProps) {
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
              defaultValue={props.d.caps.perProfileDaily}
              disabled={props.busy}
              onBlur={props.capBlur('perProfileDaily')}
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
              defaultValue={props.d.caps.instanceDaily}
              disabled={props.busy}
              onBlur={props.capBlur('instanceDaily')}
            />
          </span>
        </div>
        <div {...sx(null, adm.hint)} style={{ 'margin-top': '10px' }}>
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
              defaultValue={props.d.maxMessageLen}
              disabled={props.busy}
              onBlur={(e) =>
                +e.currentTarget.value !== props.d.maxMessageLen &&
                props.patch({ maxMessageLen: +e.currentTarget.value })
              }
            />
          </span>
        </div>
        <div {...sx(null, adm.hint)} style={{ 'margin-top': '10px' }}>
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
              defaultValue={props.d.maxOutputTokens}
              disabled={props.busy}
              onBlur={(e) =>
                +e.currentTarget.value !== props.d.maxOutputTokens &&
                props.patch({ maxOutputTokens: +e.currentTarget.value })
              }
            />
          </span>
        </div>

        <div {...sx(null, adm.groupTitle)} style={{ 'margin-top': '14px' }}>
          Compare with others
        </div>
        <div class="row between" style={{ gap: '12px', 'align-items': 'flex-start' }}>
          <div {...sx(null, adm.hint)} style={{ margin: '0' }}>
            <b>Let people compare with each other.</b> Anonymous medians (estimated 1RM, sessions per week) across
            profiles that opt in; at least three must share before anyone sees a number. Each person switches themselves
            on in the Coach chat, and sees nothing unless they do.
          </div>
          <Switch checked={!!props.d.community} disabled={props.busy} onChange={(v) => props.patch({ community: v })} />
        </div>

        <div {...sx(null, adm.groupTitle)} style={{ 'margin-top': '14px' }}>
          Web research
        </div>
        <div class="row between" style={{ gap: '12px', 'align-items': 'flex-start' }}>
          <div {...sx(null, adm.hint)} style={{ margin: '0' }}>
            <b>Let the Coach search the web for chat questions.</b> Uses the provider's own search tool (Anthropic web
            search, OpenAI web search, Google Search grounding, OpenRouter's web plugin), which most providers bill per
            search on top of tokens. Each person also switches it on for themselves, and the chat shows the pages it
            used.{props.meta.web === false ? ' The current provider has no search tool.' : ''}
          </div>
          <Switch checked={!!props.d.web} disabled={props.busy} onChange={(v) => props.patch({ web: v })} />
        </div>

        <div {...sx(null, adm.groupTitle)} style={{ 'margin-top': '14px' }}>
          Routines library
        </div>
        <div {...sx(null, adm.hint)}>
          Where the app looks for community routines the Coach can suggest, next to the built-in starter plans
          (docs/ROUTINES_LIBRARY.md). Empty is opengym.ch's; <code {...sx(null, adm.code)}>off</code> keeps to the
          built-in ones. The app fetches it, not this server.
        </div>
        <For each={[props.d.routinesUrl || '']}>
          {() => (
            <TextField
              defaultValue={props.d.routinesUrl || ''}
              placeholder="https://opengym.ch/routines/index.json"
              inputmode="url"
              autocapitalize="none"
              autocorrect="off"
              onBlur={(e) =>
                e.currentTarget.value !== (props.d.routinesUrl || '') &&
                props.patch({ routinesUrl: e.currentTarget.value })
              }
            />
          )}
        </For>

        <div {...sx(null, adm.groupTitle)} style={{ 'margin-top': '14px' }}>
          Whose account pays
        </div>
        <div {...sx(null, adm.hint)}>
          {props.d.authMode === 'profile'
            ? 'Each profile signs in with their own account.'
            : props.d.auth?.type === 'apikey' || props.meta.http
              ? 'One API key for the whole instance: every profile may use the Coach with it, and the daily limits above are what bound the spend.'
              : props.d.boundUid
                ? "One personal account, already in use by one profile. Every other profile is refused, so nobody spends somebody else's subscription."
                : 'One personal account. The first profile to use it becomes the only one allowed to; every other profile is then refused. Paste an API key instead if the whole instance should have the Coach.'}
        </div>

        <div {...sx(null, adm.groupTitle)} style={{ 'margin-top': '14px' }}>
          Isolation
        </div>
        <div {...sx(null, adm.hint)}>
          {props.d.unprivileged && !props.d.unprivileged.ok ? (
            <span style={{ color: 'var(--red)' }}>
              Jobs are blocked: {props.d.unprivileged.why}. Nothing runs until this is fixed.
            </span>
          ) : props.d.unprivileged?.dropped ? (
            'Jobs run as a separate unprivileged user that cannot read your data directory or secrets.'
          ) : props.d.unprivileged?.why?.includes('no child process') ? (
            'Not needed for this provider. It makes an HTTPS request and starts no program on this server.'
          ) : (
            "Jobs run with the server's own user on this host (no separate user to drop to)."
          )}
        </div>
      </div>
    </details>
  )
}
