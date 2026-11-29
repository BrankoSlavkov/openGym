/** @jsxImportSource @solidjs/web */
import { createSignal, Show } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { startCoachChatGpt, finishCoachChatGpt } from '../../data/coach-admin.solid.ts'
import { Button, TextField } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import { message } from './coach-text.ts'

/* Sign in with ChatGPT for plan usage (api/coach/chatgpt-plan.js). OpenAI sends the browser back
   to a loopback address on this computer, which no page answers: the address it shows is what
   finishes the sign-in here. */
export default function ChatGptSignIn(props: { onDone: () => unknown }) {
  const toast = useUI.getState().toast
  const [started, setStarted] = createSignal(false)
  const [cb, setCb] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const start = async () => {
    setBusy(true)
    try {
      const r = await startCoachChatGpt()
      window.open(r.url, '_blank', 'noopener')
      setStarted(true)
    } catch (e) {
      toast(message(e))
    }
    setBusy(false)
  }
  const finish = async () => {
    setBusy(true)
    try {
      const r = await finishCoachChatGpt({ callback: cb().trim() })
      toast('Signed in' + (r.account ? ' as ' + r.account : ''))
      setCb('')
      setStarted(false)
      props.onDone()
    } catch (e) {
      toast(message(e))
    }
    setBusy(false)
  }
  return (
    <div style={{ 'flex-basis': '100%' }}>
      <Button size="sm" variant="primary" icon="person" disabled={busy()} onClick={start}>
        Continue with ChatGPT
      </Button>
      <Show when={started()}>
        <>
          <div {...sx(null, adm.hint)} style={{ margin: '10px 0 6px' }}>
            Allow plan use on the ChatGPT page. It then sends you to <code {...sx(null, adm.code)}>127.0.0.1:1455</code>
            , which shows an error page: that is expected. Copy that whole address from the address bar and paste it
            here.
          </div>
          <TextField
            value={cb()}
            placeholder="http://127.0.0.1:1455/auth/callback?code=…"
            autocapitalize="none"
            autocorrect="off"
            onInput={(e) => setCb(e.currentTarget.value)}
          />
          <div {...sx(null, adm.actions)} style={{ 'margin-top': '8px' }}>
            <Button
              {...sx(null, adm.actionBtn)}
              size="sm"
              variant="primary"
              icon="check"
              disabled={busy() || !cb().trim()}
              onClick={finish}
            >
              Finish sign-in
            </Button>
          </div>
        </>
      </Show>
      <div {...sx(null, adm.hint)} style={{ margin: '6px 0 0' }}>
        Uses your ChatGPT plan's limits, shared with ChatGPT itself.{' '}
        <a href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">
          Manage usage
        </a>{' '}
        there.
      </div>
    </div>
  )
}
