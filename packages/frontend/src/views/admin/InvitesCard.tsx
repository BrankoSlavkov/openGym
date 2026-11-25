import type { Invite } from '../../generated/models/index.ts'
import { useUI } from '../../store/useUI.ts'
import { api } from '../../lib/api.ts'
import { confirmSheet } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'

interface InvitesCardProps {
  invites: Invite[] | null
  reload: () => void
  inviteOnly: boolean
}
export default function InvitesCard({ invites, reload, inviteOnly }: InvitesCardProps) {
  const toast = useUI((s) => s.toast)
  const gen = () =>
    api<{ invite: Invite }>('/api/admin/invites/new', { method: 'POST', body: '{}' })
      .then(({ invite }) => {
        const code = invite.code ?? ''
        navigator.clipboard?.writeText(code).catch(() => {})
        toast('Code ' + code + ' created & copied')
        reload()
      })
      .catch((e) => toast(e.message))
  const revoke = (code: string) =>
    confirmSheet({
      title: 'Revoke code ' + code + '?',
      message: 'Anyone who has it can no longer use it. People who already signed up with it are not affected.',
      confirmText: 'Revoke',
      danger: true,
      onConfirm: () =>
        api('/api/admin/invites/revoke', { method: 'POST', body: JSON.stringify({ code }) })
          .then(() => {
            toast('Code revoked')
            reload()
          })
          .catch((e) => toast(e.message)),
    })
  const copy = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {})
    toast('Copied ' + code)
  }
  const open = (invites || []).filter((i): i is Invite & { code: string } => !i.usedBy && typeof i.code === 'string')
  const used = (invites || []).filter((i) => i.usedBy)
  return (
    <div className="card">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Invite codes</h2>
        <Button variant="primary" size="sm" onClick={gen} icon="plus">
          New code
        </Button>
      </div>
      <div {...sx(null, adm.lead)}>
        {inviteOnly
          ? 'Sign-up is invite-only: someone needs one of these codes to create a profile. Each code works once.'
          : 'Sign-up is open, so codes are optional here. They only record who invited whom.'}
      </div>
      {open.length ? (
        <>
          <div {...sx(null, adm.groupTitle)}>Unused · tap to copy</div>
          {open.map((i) => (
            <div
              key={i.code}
              className="row between"
              style={{ padding: '6px 0', borderBottom: 'var(--hair) solid var(--sep)' }}
            >
              <button {...sx(null, adm.codeChip)} onClick={() => copy(i.code)} aria-label={'copy ' + i.code}>
                {i.code}
              </button>
              <div className="row" style={{ gap: 4 }}>
                <button {...sx('iconbtn', adm.iconBtn)} onClick={() => copy(i.code)} aria-label="copy">
                  <Icon name="copy" />
                </button>
                <button
                  {...sx('iconbtn', adm.iconBtn)}
                  style={{ color: 'var(--red)' }}
                  onClick={() => revoke(i.code)}
                  aria-label="revoke"
                >
                  <Icon name="trash" />
                </button>
              </div>
            </div>
          ))}
        </>
      ) : null}
      {used.length ? (
        <>
          <div {...sx(null, adm.groupTitle)} style={{ marginTop: open.length ? 12 : 0 }}>
            Already used
          </div>
          {used.map((i) => (
            <div key={i.code} className="row between dim" style={{ padding: '6px 0', fontSize: 'var(--fs-footnote)' }}>
              <span style={{ fontFamily: 'ui-monospace,SFMono-Regular,Menlo,monospace', letterSpacing: '.06em' }}>
                {i.code}
              </span>
              <span>→ {i.usedByName || 'used'}</span>
            </div>
          ))}
        </>
      ) : null}
      {!open.length && !used.length && (
        <div {...sx(null, adm.empty)}>No codes yet. "New code" makes one and copies it to your clipboard.</div>
      )}
    </div>
  )
}
