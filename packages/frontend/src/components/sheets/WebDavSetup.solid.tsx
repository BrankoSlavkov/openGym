/** @jsxImportSource @solidjs/web */
import { Show, createMemo, createSignal, untrack } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { sessionSignal } from '../../data/session.solid.ts'
import { folderUrl, urlProblem, errorText, saveConfig, DavError } from '../../lib/webdav.ts'
import { currentOwner, setPassword, getPassword, clientFor, runBackup, webdavView } from '../../lib/webdav-run.ts'
import { Button, TextField } from '../ui.solid.ts'
import Icon from '../Icon.solid.tsx'

type ConfigView = NonNullable<ReturnType<typeof webdavView>>
type SheetProps = { close: () => void }
const toast = (msg: string) => useUI.getState().toast(msg)
const WEBDAV_DOCS = 'https://github.com/DuarteSantos8/openGym/blob/main/docs/WEBDAV_BACKUP.md'

export function WebDavSetup(props: SheetProps & { cfg?: ConfigView | null }) {
  const [url, setUrl] = createSignal(() => props.cfg?.url || '')
  const [user, setUser] = createSignal(() => props.cfg?.user || '')
  const [pass, setPass] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const [err, setErr] = createSignal<string | null>(null)
  const signal = untrack(sessionSignal)
  const current = () => !signal.aborted
  const problem = createMemo(() => (url() ? urlProblem(url()) : null))
  const save = async () => {
    if (!current() || busy()) return
    const p = urlProblem(url())
    const folder = folderUrl(url())
    if (p || !folder) {
      setErr(p || 'That does not look like an address.')
      return
    }
    setBusy(true)
    setErr(null)
    // Bound to whoever sets it up: another account on this device never backs up into it.
    const next = {
      ...(props.cfg || {}),
      url: folder,
      user: user().trim(),
      daily: props.cfg ? props.cfg.daily : true,
      owner: currentOwner() || props.cfg?.owner || undefined,
    }
    try {
      const password = pass() || (await getPassword())
      if (!current()) return
      if (!password) throw new DavError('no-password')
      // Tried before anything is kept: reading the folder's list proves the address and the login.
      const client = await clientFor(next, password)
      if (!current()) return
      await client.index()
      if (!current()) return
      // Both writes happen in this turn. Secure storage keeps the password in page memory.
      void setPassword(password)
      setPass('')
      saveConfig(next)
      toast('Connected. Your first backup goes up now.')
      void runBackup({ manual: true, signal }).then((r) => {
        if (current() && !r.ok && r.error) toast(errorText(r.error))
      })
      if (props.cfg) props.close()
    } catch (e) {
      if (current()) setErr(errorText(e))
    } finally {
      if (current()) setBusy(false)
    }
  }
  return (
    <>
      <div class="intg-head">
        <h3 class="intg-h">
          <Icon name="cloud" />
          <span>WebDAV backup</span>
        </h3>
      </div>
      <p class="intg-lead">
        A copy of everything, once a day, in a folder of your own: Nextcloud, ownCloud, a NAS, anything that speaks
        WebDAV. Your server, nobody else’s.
      </p>
      <label class="intg-label" for="dav-url">
        Folder address
      </label>
      <TextField
        id="dav-url"
        type="url"
        inputmode="url"
        autocapitalize="off"
        autocorrect="off"
        spellcheck={false}
        placeholder="https://cloud.example.com/remote.php/dav/files/me/openGym/"
        value={url()}
        onInput={(e) => setUrl(e.currentTarget.value)}
      />
      <Show when={problem()}>
        <div class="small" style={{ color: 'var(--red)', 'margin-top': '4px' }}>
          {problem()}
        </div>
      </Show>
      <label class="intg-label" for="dav-user">
        User name
      </label>
      <TextField
        id="dav-user"
        autocapitalize="off"
        autocorrect="off"
        spellcheck={false}
        autocomplete="username"
        value={user()}
        onInput={(e) => setUser(e.currentTarget.value)}
      />
      <label class="intg-label" for="dav-pass">
        Password
      </label>
      <TextField
        id="dav-pass"
        type="password"
        autocomplete="current-password"
        value={pass()}
        onInput={(e) => setPass(e.currentTarget.value)}
        placeholder={props.cfg ? 'Leave empty to keep the one saved' : 'An app password is best'}
      />
      <p class="sect-f" style={{ 'margin-top': '6px' }}>
        The password stays on this device, in its secure storage. It is never synced or put in a backup.
      </p>
      <Show when={err()}>
        <div class="small" role="alert" style={{ color: 'var(--red)', margin: '4px 0 10px' }}>
          {err()}
        </div>
      </Show>
      <Button variant="primary" disabled={busy() || !url() || !!problem()} onClick={save}>
        {busy() ? 'Checking…' : 'Connect'}
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="tinted" onClick={() => window.open(WEBDAV_DOCS, '_blank', 'noopener')}>
        How to set it up
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={props.close}>
        {props.cfg ? 'Cancel' : 'Done'}
      </Button>
    </>
  )
}
