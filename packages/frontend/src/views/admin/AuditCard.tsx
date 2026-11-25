import { useEffect, useState } from 'react'
import type { AdminAudit200, AuditEvent } from '../../generated/models/index.ts'
import { useUI } from '../../store/useUI.ts'
import { api } from '../../lib/api.ts'
import { fmtNum } from '../../lib/format.ts'
import { auditCat, auditLine, fmtWhen } from '../../lib/audit.ts'
import { confirmSheet } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'

// Who signed in, who tried and failed, what an admin changed. A card rather than its own route:
// the dashboard is deliberately one page of cards, and the 95 % use of this is a glance at the
// last twenty events. Paging follows Library.tsx's house style — "Show more", not page numbers.
export default function AuditCard({ tick, owner }: { tick: number; owner: boolean }) {
  const toast = useUI((s) => s.toast)
  const [meta, setMeta] = useState<AdminAudit200 | null>(null) // last response minus the rows: total, retention, …
  const [rows, setRows] = useState<AuditEvent[]>([])
  const [cat, setCat] = useState('')

  const load = (c: string, before?: number | null) =>
    api<AdminAudit200>('/api/admin/audit?limit=50&cat=' + c + (before ? '&before=' + before : ''))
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
  useEffect(() => {
    void load(cat)
  }, [tick])

  const clear = () =>
    confirmSheet({
      title: 'Clear the activity log?',
      message: 'Every recorded event is deleted. The clear itself is logged, so the gap stays visible.',
      confirmText: 'Clear',
      danger: true,
      onConfirm: () =>
        api('/api/admin/audit/clear', { method: 'POST', body: '{}' })
          .then(() => {
            toast('Activity log cleared')
            pick(cat)
          })
          .catch((e) => toast(e.message)),
    })

  if (meta && !meta.enabled) return null // AUDIT_LOG=0 — the card isn't there at all

  return (
    <div className="card">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Activity log</h2>
        {/* Clearing is the owner's alone: an admin could otherwise erase what they did. */}
        {owner && (
          <button
            {...sx('iconbtn', adm.iconBtn)}
            style={{ color: 'var(--red)' }}
            onClick={clear}
            aria-label="clear log"
          >
            <Icon name="trash" />
          </button>
        )}
      </div>
      <div {...sx(null, adm.lead)}>
        Who signed in, what failed, and what an admin changed.
        {meta
          ? ' ' +
            fmtNum(meta.total ?? 0) +
            ' events' +
            (meta.retention?.days ? ', kept for ' + meta.retention.days + ' days' : '') +
            (meta.ip_mode === 'off' ? ', without IP addresses' : '') +
            '.'
          : ''}
      </div>
      <div className="chips" style={{ marginBottom: 10 }}>
        {(
          [
            ['', 'All'],
            ['auth', 'Sign-ins'],
            ['admin', 'Admin'],
            ['fail', 'Failed'],
          ] as const
        ).map(([v, l]) => (
          <button key={v} className={'chip' + (cat === v ? ' on' : '')} onClick={() => pick(v)}>
            {l}
          </button>
        ))}
      </div>
      {rows.map((e) => {
        const line = auditLine(e)
        return (
          <div
            key={e.id}
            className="row between"
            style={{ padding: '8px 2px', borderBottom: 'var(--hair) solid var(--sep)' }}
          >
            <div className="grow">
              <div className="small" style={{ fontWeight: 600 }}>
                {line.title}
                {/* a red pill, not a red row: twenty fumbled Face IDs in a row shouldn't read as an incident */}
                {!e.ok && (
                  <span {...sx('adm-pill', ...pill('bad'))} style={{ marginInlineStart: 6 }}>
                    failed
                  </span>
                )}
                {auditCat(e.ev) === 'admin' && (
                  <span {...sx('adm-pill', ...pill('acc'))} style={{ marginInlineStart: 6 }}>
                    admin
                  </span>
                )}
              </div>
              {line.sub && (
                <div className="dim" style={{ fontSize: 'var(--fs-caption2)' }}>
                  {line.sub}
                </div>
              )}
            </div>
            <span className="small muted" style={{ flex: 'none', marginInlineStart: 8 }}>
              {fmtWhen(e.ts, meta?.now)}
            </span>
          </div>
        )
      })}
      {meta && !rows.length && <div {...sx(null, adm.empty)}>Nothing logged yet.</div>}
      {meta?.nextBefore && (
        <div style={{ marginTop: 10 }}>
          <Button size="sm" onClick={() => load(cat, meta.nextBefore)}>
            Show more
          </Button>
        </div>
      )}
    </div>
  )
}
