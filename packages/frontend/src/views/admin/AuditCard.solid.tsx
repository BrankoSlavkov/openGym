/** @jsxImportSource @solidjs/web */
import { createEffect, createSignal, untrack, Show, For, createMemo } from 'solid-js'
import type { AdminAudit200, AuditEvent } from '../../generated/models/index.ts'
import { useUI } from '../../store/useUI.ts'
import { getAdminAudit, clearAdminAudit } from '../../data/admin.solid.ts'
import { readFresh } from '../../data/session.solid.ts'
import { fmtNum } from '../../lib/format.ts'
import { auditCat, auditLine, fmtWhen } from '../../lib/audit.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'

// Who signed in, who tried and failed, what an admin changed. A card rather than its own route:
// the dashboard is deliberately one page of cards, and the 95 % use of this is a glance at the
// last twenty events. Paging follows Library.tsx's house style — "Show more", not page numbers.
export default function AuditCard(props: { tick: number; owner: boolean }) {
  const toast = useUI.getState().toast
  const [meta, setMeta] = createSignal<AdminAudit200 | null>(null) // last response minus the rows: total, retention, …
  const [rows, setRows] = createSignal<AuditEvent[]>([])
  const [cat, setCat] = createSignal('')

  const load = (c: string, before?: number | null) =>
    readFresh(getAdminAudit, c, before)
      .then((r) => {
        setMeta(r)
        const events = r.events || []
        setRows((x) => (before ? x.concat(events) : events))
      })
      .catch((e) => toast(e.message))
  const pick = (c: string) => {
    setCat(c)
    setRows([])
    setMeta(null)
    void load(c)
  }
  // Reloads on mount and whenever the header's ↻ bumps the tick. Deliberately not on the 15s
  // poll that drives "training now": this is history, not presence.
  createEffect(
    () => props.tick,
    () => {
      void load(untrack(cat))
    },
  )

  const clear = () =>
    confirmSheet({
      title: 'Clear the activity log?',
      message: 'Every recorded event is deleted. The clear itself is logged, so the gap stays visible.',
      confirmText: 'Clear',
      danger: true,
      onConfirm: () =>
        clearAdminAudit()
          .then(() => {
            toast('Activity log cleared')
            pick(cat())
          })
          .catch((e) => toast(e.message)),
    })

  return (
    <Show when={!meta() || meta()?.enabled}>
      <div class="card">
        <div class="row between">
          <h2 style={{ margin: '0' }}>Activity log</h2>
          {/* Clearing is the owner's alone: an admin could otherwise erase what they did. */}
          <Show when={props.owner}>
            <button
              {...sx('iconbtn', adm.iconBtn)}
              style={{ color: 'var(--red)' }}
              onClick={clear}
              aria-label="clear log"
            >
              <Icon name="trash" />
            </button>
          </Show>
        </div>
        <div {...sx(null, adm.lead)}>
          Who signed in, what failed, and what an admin changed.
          {meta()
            ? ' ' +
              fmtNum(meta()?.total ?? 0) +
              ' events' +
              (meta()?.retention?.days ? ', kept for ' + meta()?.retention?.days + ' days' : '') +
              (meta()?.ip_mode === 'off' ? ', without IP addresses' : '') +
              '.'
            : ''}
        </div>
        <div class="chips" style={{ 'margin-bottom': '10px' }}>
          <For
            each={
              [
                ['', 'All'],
                ['auth', 'Sign-ins'],
                ['admin', 'Admin'],
                ['fail', 'Failed'],
              ] as const
            }
          >
            {([v, l]) => (
              <button class={'chip' + (cat() === v ? ' on' : '')} onClick={() => pick(v)}>
                {l}
              </button>
            )}
          </For>
        </div>
        <For each={rows()} keyed={(e) => e.id}>
          {(e) => {
            const line = createMemo(() => auditLine(e()))
            return (
              <div class="row between" style={{ padding: '8px 2px', 'border-bottom': 'var(--hair) solid var(--sep)' }}>
                <div class="grow">
                  <div class="small" style={{ 'font-weight': '600' }}>
                    {line().title}
                    {/* a red pill, not a red row: twenty fumbled Face IDs in a row shouldn't read as an incident */}
                    <Show when={!e().ok}>
                      <span {...sx('adm-pill', ...pill('bad'))} style={{ 'margin-inline-start': '6px' }}>
                        failed
                      </span>
                    </Show>
                    <Show when={auditCat(e().ev) === 'admin'}>
                      <span {...sx('adm-pill', ...pill('acc'))} style={{ 'margin-inline-start': '6px' }}>
                        admin
                      </span>
                    </Show>
                  </div>
                  <Show when={line().sub}>
                    <div class="dim" style={{ 'font-size': 'var(--fs-caption2)' }}>
                      {line().sub}
                    </div>
                  </Show>
                </div>
                <span class="small muted" style={{ flex: 'none', 'margin-inline-start': '8px' }}>
                  {fmtWhen(e().ts, meta()?.now)}
                </span>
              </div>
            )
          }}
        </For>
        <Show when={meta() && !rows().length}>
          <div {...sx(null, adm.empty)}>Nothing logged yet.</div>
        </Show>
        <Show when={meta()?.nextBefore}>
          <div style={{ 'margin-top': '10px' }}>
            <Button size="sm" onClick={() => load(cat(), meta()?.nextBefore)}>
              Show more
            </Button>
          </div>
        </Show>
      </div>
    </Show>
  )
}
