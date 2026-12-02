/** @jsxImportSource @solidjs/web */
// The same registration as the sign-in screen's, reached from Settings instead (was RegisterInline.tsx).
// It asks for the invite code on the same terms: an invite-only instance rejects a registration
// without one, so a form that cannot collect it is a form that cannot succeed.
import { createSignal, onSettled, Show } from 'solid-js'
import { useStore, hasData } from '../../../store/useStore.ts'
import { useUI } from '../../../store/useUI.ts'
import { errorInfo } from '../../../lib/error-info.ts'
import { passkeyRegister, passkeyError } from '../../../lib/api.ts'
import { accountScope, readInviteOnly } from '../../../data/account-auth.solid.ts'
import Button from '../../../components/Button.solid.tsx'
import { TextField } from '../../../components/ui.solid.ts'

const toast = (msg: string) => useUI.getState().toast(msg)

export function RegisterInline(props: { close: () => void }) {
  let nameEl: HTMLInputElement | undefined
  const [code, setCode] = createSignal('')
  const [inviteOnly, setInviteOnly] = createSignal(false)
  onSettled(() => {
    readInviteOnly(accountScope())
      .then((v) => setInviteOnly(v))
      .catch(() => {})
  })
  const go = async () => {
    const n = (nameEl?.value || '').trim()
    if (!n) {
      toast('Enter a name')
      return
    }
    if (inviteOnly() && !code().trim()) {
      toast('An invite code is required')
      return
    }
    try {
      const u = await passkeyRegister(n, code().trim())
      const st = useStore.getState()
      st.setUser(u)
      props.close()
      if (hasData(useStore.getState().S)) {
        await st.pushState()
        toast('Profile created, and your data moved into it')
      } else {
        await st.pullState()
        toast(`Welcome, ${u.name}`)
      }
    } catch (e) {
      const { name } = errorInfo(e)
      if (name !== 'NotAllowedError' && name !== 'AbortError') toast(passkeyError(e, 'Registration failed'))
    }
  }
  return (
    <>
      <h3>Create your profile</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        Pick a name, then confirm with your device.
      </div>
      <TextField ref={(el: HTMLInputElement) => (nameEl = el)} placeholder="Your name" maxlength={40} />
      <Show when={inviteOnly()}>
        <div style={{ height: '10px' }} />
        <input
          class="input"
          placeholder="Invite code"
          maxlength={40}
          value={code()}
          onInput={(e) => setCode(e.currentTarget.value.toUpperCase())}
          style={{ 'letter-spacing': '.14em', 'font-weight': '600', 'text-align': 'center' }}
        />
        <div class="dim small" style={{ 'margin-top': '6px' }}>
          This app is invite-only. Enter the code you were given.
        </div>
      </Show>
      <div style={{ height: '12px' }} />
      <Button variant="primary" onClick={go}>
        Create passkey
      </Button>
    </>
  )
}
