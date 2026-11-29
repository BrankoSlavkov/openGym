/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show } from 'solid-js'
import type { Invite } from '../../generated/models/index.ts'
import { useUI } from '../../store/useUI.ts'
import { addAdminInvite, revokeAdminInvite } from '../../data/admin.solid.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'

interface InvitesCardProps {
  invites: Invite[] | null
  reload: () => void
  inviteOnly: boolean
}
export default function InvitesCard(props: InvitesCardProps) {
  const toast = useUI.getState().toast
  const gen = () =>
    addAdminInvite()
      .then(({ invite }) => {
        const code = invite.code ?? ''
        navigator.clipboard?.writeText(code).catch(() => {})
        toast('Code ' + code + ' created & copied')
        props.reload()
      })
      .catch((e) => toast(e.message))
  const revoke = (code: string) =>
    confirmSheet({
      title: 'Revoke code ' + code + '?',
      message: 'Anyone who has it can no longer use it. People who already signed up with it are not affected.',
      confirmText: 'Revoke',
      danger: true,
      onConfirm: () =>
        revokeAdminInvite({ code })
          .then(() => {
            toast('Code revoked')
            props.reload()
          })
          .catch((e) => toast(e.message)),
    })
  const copy = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {})
    toast('Copied ' + code)
  }
  const open = createMemo(() =>
    (props.invites || []).filter((i): i is Invite & { code: string } => !i.usedBy && typeof i.code === 'string'),
  )
  const used = createMemo(() => (props.invites || []).filter((i) => i.usedBy))
  return (
    <div class="card">
      <div class="row between">
        <h2 style={{ margin: '0' }}>Invite codes</h2>
        <Button variant="primary" size="sm" onClick={gen} icon="plus">
          New code
        </Button>
      </div>
      <div {...sx(null, adm.lead)}>
        {props.inviteOnly
          ? 'Sign-up is invite-only: someone needs one of these codes to create a profile. Each code works once.'
          : 'Sign-up is open, so codes are optional here. They only record who invited whom.'}
      </div>
      {open().length ? (
        <>
          <div {...sx(null, adm.groupTitle)}>Unused · tap to copy</div>
          <For each={open()} keyed={(i) => i.code}>
            {(i) => (
              <div class="row between" style={{ padding: '6px 0', 'border-bottom': 'var(--hair) solid var(--sep)' }}>
                <button {...sx(null, adm.codeChip)} onClick={() => copy(i().code)} aria-label={'copy ' + i().code}>
                  {i().code}
                </button>
                <div class="row" style={{ gap: '4px' }}>
                  <button {...sx('iconbtn', adm.iconBtn)} onClick={() => copy(i().code)} aria-label="copy">
                    <Icon name="copy" />
                  </button>
                  <button
                    {...sx('iconbtn', adm.iconBtn)}
                    style={{ color: 'var(--red)' }}
                    onClick={() => revoke(i().code)}
                    aria-label="revoke"
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              </div>
            )}
          </For>
        </>
      ) : null}
      {used().length ? (
        <>
          <div {...sx(null, adm.groupTitle)} style={{ 'margin-top': open().length ? '12px' : '0' }}>
            Already used
          </div>
          <For each={used()} keyed={(i) => i.code}>
            {(i) => (
              <div class="row between dim" style={{ padding: '6px 0', 'font-size': 'var(--fs-footnote)' }}>
                <span
                  style={{ 'font-family': 'ui-monospace,SFMono-Regular,Menlo,monospace', 'letter-spacing': '.06em' }}
                >
                  {i().code}
                </span>
                <span>→ {i().usedByName || 'used'}</span>
              </div>
            )}
          </For>
        </>
      ) : null}
      <Show when={!open().length && !used().length}>
        <div {...sx(null, adm.empty)}>No codes yet. "New code" makes one and copies it to your clipboard.</div>
      </Show>
    </div>
  )
}
