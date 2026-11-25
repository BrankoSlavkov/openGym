import { useEffect, useRef, useState } from 'react'
import { useStore, hasData, type StoreState } from '../../store/useStore.ts'
import { errorInfo } from '../../lib/error-info.ts'
import { api, passkeyRegister, passkeyError } from '../../lib/api.ts'
import { Button, TextField } from '../../components/ui.tsx'

// The same registration as the sign-in screen's, reached from Settings instead. It asks for
// the invite code on the same terms: an invite-only instance rejects a registration without
// one, so a form that cannot collect it is a form that cannot succeed.
interface RegisterInlineProps {
  close: () => void
  setUser: StoreState['setUser']
  pushState: StoreState['pushState']
  pullState: StoreState['pullState']
  toast: (msg: string) => void
}
export function RegisterInline({ close, setUser, pushState, pullState, toast }: RegisterInlineProps) {
  const nameRef = useRef<HTMLInputElement>(null)
  const [code, setCode] = useState('')
  const [inviteOnly, setInviteOnly] = useState(false)
  useEffect(() => {
    api('/api/config')
      .then((c) => setInviteOnly(!!c.invite_only))
      .catch(() => {})
  }, [])
  const go = async () => {
    const n = (nameRef.current?.value || '').trim()
    if (!n) {
      toast('Enter a name')
      return
    }
    if (inviteOnly && !code.trim()) {
      toast('An invite code is required')
      return
    }
    try {
      const u = await passkeyRegister(n, code.trim())
      setUser(u)
      close()
      if (hasData(useStore.getState().S)) {
        await pushState()
        toast('Profile created, and your data moved into it')
      } else {
        await pullState()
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
      <div className="muted small" style={{ marginBottom: 14 }}>
        Pick a name, then confirm with your device.
      </div>
      <TextField ref={nameRef} placeholder="Your name" maxLength={40} />
      {inviteOnly && (
        <>
          <div style={{ height: 10 }} />
          <input
            className="input"
            placeholder="Invite code"
            maxLength={40}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            style={{ letterSpacing: '.14em', fontWeight: 600, textAlign: 'center' }}
          />
          <div className="dim small" style={{ marginTop: 6 }}>
            This app is invite-only. Enter the code you were given.
          </div>
        </>
      )}
      <div style={{ height: 12 }} />
      <Button variant="primary" onClick={go}>
        Create passkey
      </Button>
    </>
  )
}
