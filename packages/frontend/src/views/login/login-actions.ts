// What the sign-in screen's buttons do, framework-free (views/Login.solid.tsx, migration-plan.md, A5).
// The auth flows themselves are lib/api.ts's; this only carries on after them, as Login.tsx did.
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { passkeyLogin, passkeyError } from '../../lib/api.ts'
import { askAddDeviceData } from '../../components/sheets/solid-sheets-lazy.ts'
import { dismissed } from '../../components/password/password-core.ts'

/** Sign in with a passkey; a prompt the person closed is their answer, not a failure to report. */
export async function passkeySignIn() {
  try {
    const u = await passkeyLogin()
    const st = useStore.getState()
    st.setUser(u, { adopt: true })
    await st.adoptProfile(askAddDeviceData)
    useUI.getState().toast(`Welcome back, ${u.name}`)
  } catch (e) {
    if (!dismissed(e)) useUI.getState().toast(passkeyError(e, 'Sign-in failed'))
  }
}

export const startGuest = () => useStore.getState().setGuest(true)
