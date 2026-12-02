/** @jsxImportSource @solidjs/web */
/* Redeeming a code on the device being added (migration-plan.md, D1; was DeviceLinkRedeemSheet in
   Passkeys.tsx): it creates a passkey of its own, and that passkey signs it in. The code comes from the
   link's ?link= (the store holds it, see boot()) or is typed. A code from a link is checked as the
   sheet opens, so it can say whose profile this device is joining and the passkey prompt then opens
   straight from the tap. The passkey is named after this browser (deviceLabel), which the list in
   Settings can change. Signed in afterwards like a passkey sign-in on the sign-in screen: the same
   account coming back merges what this device kept for it (adoptProfile), and another account's copy
   is kept aside for that one (setUser).

   A link opens this sheet by itself, and anyone can send one: a code for their own profile would sign
   this browser in to it with a single tap and the passkey prompt, and whatever is logged here
   afterwards would be theirs to read (login CSRF). So unless the code is for the profile this browser
   is already signed in as — told apart by id, since names are not unique and the sender chooses
   theirs — the sheet says which profile this device ends up in and to go on only with a code from a
   device of one's own (RedeemWarning), and a guest's workouts go into that profile only when the guest
   says so, even into one that has nothing yet (adoptProfile's alwaysAsk). */
import { createMemo, createSignal, onSettled, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { webauthnOK, createPasskey } from '../../lib/api.ts'
import { errorInfo } from '../../lib/error-info.ts'
import { deviceLabel } from '../../lib/device-link.ts'
import { accountScope, deviceLinkOptions, deviceLinkVerify } from '../../data/account-auth.solid.ts'
import { askAddDeviceData } from '../sheets/solid-sheets-lazy.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import { toast } from '../password/password-core.ts'
import { codeStyle, errStyle } from '../password/password-fields.ts'
import { CHALLENGE_FRESH_MS, dismissed, passkeyError, signedInUser, type CheckedCode } from './passkeys-core.ts'
import { RedeemIntro, RedeemWarning } from './RedeemWords.solid.tsx'

export function DeviceLinkRedeemSheet(props: { close: () => void }) {
  const user = useStore.select((s) => s.user)
  const pending = untrack(() => useStore.getState().linkCode)
  const [code, setCode] = createSignal(pending || '')
  const [info, setInfo] = createSignal<CheckedCode | null>(null) // { code, cid, options, id, name, at } from checking the code
  const [busy, setBusy] = createSignal(false)
  const [err, setErr] = createSignal<string | null>(null)
  let input: HTMLInputElement | undefined
  // Read for the account signed in now: an answer that lands after another one signed in is dropped.
  const check = async (c: string) => {
    const r = await deviceLinkOptions(accountScope(), c)
    const i = { ...r, code: c, at: Date.now() }
    setInfo(i)
    return i
  }
  onSettled(() => {
    if (!webauthnOK()) return
    if (pending) {
      check(pending).catch((e) => {
        if (!dismissed(e)) setErr(passkeyError(e))
      })
      return
    }
    const t = setTimeout(() => input?.focus(), 250)
    return () => clearTimeout(t)
  })
  const submit = async (ev: SubmitEvent) => {
    ev.preventDefault()
    if (busy()) return
    const c = code().trim()
    if (!c) {
      setErr('Enter the code from your other device.')
      return
    }
    setBusy(true)
    setErr(null)
    let spent = false
    try {
      const known = info()
      const i = known && known.code === c && Date.now() - known.at < CHALLENGE_FRESH_MS ? known : await check(c)
      if (!i.options) throw new Error('No passkey options to create from')
      const credential = await createPasskey(i.options)
      spent = true
      const r = await deviceLinkVerify({ code: c, cid: i.cid as string, credential, name: deviceLabel() })
      const u = signedInUser(r.user)
      const st = useStore.getState()
      useStore.setState({ linkCode: null })
      const same = st.user?.id === u.id
      // Another profile: its question decides what becomes of this copy, and nothing syncs before
      // it is answered (adoptProfile).
      st.setUser(u, same ? undefined : { adopt: { alwaysAsk: true } })
      props.close()
      if (same) {
        toast('Passkey added')
        return
      }
      // Signed in by now whatever happens next: a pull that fails is the sync banner's to say
      // (adoptProfile records it), not a reason to hide that this device got in.
      await st.adoptProfile(askAddDeviceData, { alwaysAsk: true }).catch(() => {})
      // Not "Welcome back": this may be the first time this person has seen that profile.
      toast(`Signed in as ${u.name}`)
    } catch (e) {
      if (!dismissed(e)) setErr(passkeyError(e))
      // Answered by the server, the challenge is gone; the next try asks for a new one.
      if (spent || errorInfo(e).status) setInfo(null)
    } finally {
      setBusy(false)
    }
  }
  const joining = createMemo(() => {
    const i = info()
    return i && i.code === code().trim() ? i : null
  })
  return (
    <Show
      when={webauthnOK()}
      fallback={
        <>
          <h3>Add this device</h3>
          <div class="muted small">
            This browser cannot create passkeys, so it cannot be added with a code. Open the link in a browser that can.
          </div>
          <div style={{ height: '12px' }} />
          <Button onClick={() => props.close()}>Done</Button>
        </>
      }
    >
      <h3>Add this device</h3>
      <RedeemIntro joining={joining()} />
      <Show when={joining() && joining()?.id !== user()?.id ? joining() : null}>
        {(j) => <RedeemWarning joining={j()} user={user()} />}
      </Show>
      <form onSubmit={submit} novalidate>
        <input
          ref={(el) => (input = el)}
          class="input"
          name="device-code"
          autocomplete="one-time-code"
          placeholder="Code from your other device"
          maxlength={20}
          value={code()}
          onInput={(e) => setCode(e.currentTarget.value.toUpperCase())}
          autocapitalize="characters"
          autocorrect="off"
          spellcheck={false}
          dir="ltr"
          style={codeStyle}
        />
        <Show when={err()}>
          {(m) => (
            <div class="small" role="alert" style={errStyle}>
              {m()}
            </div>
          )}
        </Show>
        <div style={{ height: '12px' }} />
        <Button type="submit" variant="primary" disabled={busy()}>
          Create passkey
        </Button>
      </form>
    </Show>
  )
}

export const openDeviceLinkRedeemSheet = () => openSolidSheet((close) => <DeviceLinkRedeemSheet close={close} />)
