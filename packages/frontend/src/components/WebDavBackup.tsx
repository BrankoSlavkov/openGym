import { useEffect, useState } from 'react'
import { useUI } from '../store/useUI.ts'
import { useStore } from '../store/useStore.ts'
import { fmtAgo } from '../lib/format.ts'
import { loadConfig, saveConfig, onConfigChange, urlProblem, folderUrl, errorText, DavError } from '../lib/webdav.ts'
import {
  runBackup,
  listBackups,
  fetchBackup,
  forgetWebdav,
  getPassword,
  setPassword,
  clientFor,
  currentOwner,
  claimWebdav,
  webdavView,
} from '../lib/webdav-run.ts'
import { confirmBackupImport } from './backup-restore.ts'
import { confirmSheet } from '../sheets.tsx'
import { Section, Row, Switch, Button, TextField } from './ui.tsx'
import Icon from './Icon.tsx'

type ConfigView = NonNullable<ReturnType<typeof webdavView>>
type BackupItem = Awaited<ReturnType<typeof listBackups>>[number]
type SheetProps = { close: () => void }

/* Settings → Data & backup → WebDAV backup (#582): the folder,
   the name and password, a daily backup on this device, Back up now and Restore. The rules and
   the client are lib/webdav.js; the runs lib/webdav-run.js. */

const WEBDAV_DOCS = 'https://github.com/DuarteSantos8/openGym/blob/main/docs/WEBDAV_BACKUP.md'

/** This device's WebDAV settings, with `foreign` while another account than the one active set them up. */
export function useWebdavConfig() {
  const [cfg, setCfg] = useState(() => loadConfig())
  useEffect(() => onConfigChange(setCfg), [])
  const owner = useStore((s) => currentOwner(s))
  // Settings from before they had an owner become the active account's (lib/webdav-run.js).
  useEffect(() => {
    if (owner) claimWebdav(owner)
  }, [owner])
  return webdavView(cfg, owner)
}

/** The line a row or a card shows about the last backup. */
function webdavStatus(cfg: ConfigView) {
  if (cfg.foreign) return { tone: 'attention', text: 'This backup belongs to another account' }
  if (cfg.last && !cfg.last.ok) return { tone: 'attention', text: errorText({ code: cfg.last.msg }) }
  if (cfg.lastOk) return { tone: 'ok', text: `Last backup ${fmtAgo(cfg.lastOk)}` }
  return { tone: 'ok', text: 'No backup yet' }
}

export const webdavSheet = () => useUI.getState().openSheet((close) => <WebDavSheet close={close} />)

export function WebDavSheet({ close }: SheetProps) {
  const cfg = useWebdavConfig()
  if (cfg?.foreign) return <WebDavForeign close={close} />
  return cfg ? <WebDavManage cfg={cfg} close={close} /> : <WebDavSetup close={close} />
}

const confirmForget = () =>
  confirmSheet({
    title: 'Disconnect WebDAV?',
    message: 'This device stops backing up and forgets the password. The backups already in the folder stay there.',
    confirmText: 'Disconnect',
    danger: true,
    onConfirm: () => {
      void forgetWebdav()
      toast('Disconnected')
    },
  })

/* Somebody else set this device's WebDAV backup up (a shared phone or browser): nothing of this
   account goes to their folder and nothing of theirs is read back. Their address is not shown
   either. Disconnecting frees the device for a folder of this account's own. */
function WebDavForeign({ close }: SheetProps) {
  return (
    <>
      <div className="intg-head">
        <h3 className="intg-h">
          <Icon name="cloud" />
          <span>WebDAV backup</span>
        </h3>
        <span className="intg-pill attention">Paused</span>
      </div>
      <p className="intg-note warn" role="status">
        This backup belongs to another account
      </p>
      <p className="intg-lead">
        Someone else set it up on this device, so nothing of yours goes to their folder. Disconnect it to set up your
        own.
      </p>
      <div className="sect-b intg-end">
        <button type="button" className="lrow tap danger" onClick={confirmForget}>
          <Icon name="trash" className="intg-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Disconnect</span>
          </span>
        </button>
      </div>
      <div style={{ height: 8 }} />
      <Button variant="plain" onClick={close}>
        Done
      </Button>
    </>
  )
}

const toast = (m: string) => useUI.getState().toast(m)

function WebDavSetup({ close, cfg = null }: SheetProps & { cfg?: ConfigView | null }) {
  const [url, setUrl] = useState(cfg?.url || '')
  const [user, setUser] = useState(cfg?.user || '')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const problem = url ? urlProblem(url) : null
  const save = async () => {
    const p = urlProblem(url)
    const folder = folderUrl(url)
    if (p || !folder) {
      setErr(p || 'That does not look like an address.')
      return
    }
    setBusy(true)
    setErr(null)
    // Bound to whoever sets it up: another account on this device never backs up into it.
    const next = {
      ...(cfg || {}),
      url: folder,
      user: user.trim(),
      daily: cfg ? cfg.daily : true,
      owner: currentOwner() || cfg?.owner || undefined,
    }
    try {
      const password = pass || (await getPassword())
      if (!password) throw new DavError('no-password')
      // Tried before anything is kept: reading the folder's list proves the address and the login.
      const client = await clientFor(next, password)
      await client.index()
      await setPassword(password)
      saveConfig(next)
      toast('Connected. Your first backup goes up now.')
      runBackup({ manual: true }).then((r) => {
        if (!r.ok && r.error) toast(errorText(r.error))
      })
      if (cfg) close()
    } catch (e) {
      setErr(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="intg-head">
        <h3 className="intg-h">
          <Icon name="cloud" />
          <span>WebDAV backup</span>
        </h3>
      </div>
      <p className="intg-lead">
        A copy of everything, once a day, in a folder of your own: Nextcloud, ownCloud, a NAS, anything that speaks
        WebDAV. Your server, nobody else’s.
      </p>
      <label className="intg-label" htmlFor="dav-url">
        Folder address
      </label>
      <TextField
        id="dav-url"
        type="url"
        inputMode="url"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="https://cloud.example.com/remote.php/dav/files/me/openGym/"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />
      {problem && (
        <div className="small" style={{ color: 'var(--red)', marginTop: 4 }}>
          {problem}
        </div>
      )}
      <label className="intg-label" htmlFor="dav-user">
        User name
      </label>
      <TextField
        id="dav-user"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="username"
        value={user}
        onChange={(e) => setUser(e.target.value)}
      />
      <label className="intg-label" htmlFor="dav-pass">
        Password
      </label>
      <TextField
        id="dav-pass"
        type="password"
        autoComplete="current-password"
        value={pass}
        onChange={(e) => setPass(e.target.value)}
        placeholder={cfg ? 'Leave empty to keep the one saved' : 'An app password is best'}
      />
      <p className="sect-f" style={{ marginTop: 6 }}>
        The password stays on this device, in its secure storage. It is never synced or put in a backup.
      </p>
      {err && (
        <div className="small" role="alert" style={{ color: 'var(--red)', margin: '4px 0 10px' }}>
          {err}
        </div>
      )}
      <Button variant="primary" disabled={busy || !url || !!problem} onClick={save}>
        {busy ? 'Checking…' : 'Connect'}
      </Button>
      <div style={{ height: 8 }} />
      <Button variant="tinted" onClick={() => window.open(WEBDAV_DOCS, '_blank', 'noopener')}>
        How to set it up
      </Button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>
        {cfg ? 'Cancel' : 'Done'}
      </Button>
    </>
  )
}

function WebDavManage({ cfg, close }: SheetProps & { cfg: ConfigView }) {
  const [busy, setBusy] = useState(false)
  const st = webdavStatus(cfg)
  const host = (() => {
    try {
      return new URL(cfg.url).host
    } catch {
      return cfg.url
    }
  })()
  const now = async () => {
    setBusy(true)
    const r = await runBackup({ manual: true })
    setBusy(false)
    toast(r.ok ? `Backed up to ${host}` : errorText(r.error))
  }
  const restore = async () => {
    setBusy(true)
    let list
    try {
      list = await listBackups()
    } catch (e) {
      setBusy(false)
      toast(errorText(e))
      return
    }
    setBusy(false)
    if (!list.length) {
      toast('No RepLedger backups in that folder yet.')
      return
    }
    useUI.getState().openSheet((c) => <RestoreList list={list} close={c} />)
  }
  const forget = confirmForget
  return (
    <>
      <div className="intg-head">
        <h3 className="intg-h">
          <Icon name="cloud" />
          <span>WebDAV backup</span>
        </h3>
        <span className={'intg-pill ' + (st.tone === 'attention' ? 'attention' : 'connected')}>
          {st.tone === 'attention' ? 'Needs attention' : 'Connected'}
        </span>
      </div>
      <p className="intg-lead" translate="no">
        {cfg.user ? cfg.user + ' · ' : ''}
        {host}
      </p>
      <p className={'intg-note' + (st.tone === 'attention' ? ' warn' : '')} role="status">
        {st.text}
      </p>
      <Section>
        <Row
          icon="calendar"
          iconTint="var(--blue)"
          title="Back up every day"
          subtitle="When the app is open, at most once a day, on this device."
        >
          <Switch
            aria-label="Back up every day"
            checked={cfg.daily}
            onChange={(v) => saveConfig({ ...cfg, daily: v })}
          />
        </Row>
      </Section>
      <div className="sect-b">
        <button type="button" className="lrow tap" disabled={busy} onClick={now}>
          <Icon name="share" className="intg-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Back up now</span>
          </span>
        </button>
        <button type="button" className="lrow tap" disabled={busy} onClick={restore}>
          <Icon name="download" className="intg-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Restore from a backup</span>
          </span>
        </button>
        <button
          type="button"
          className="lrow tap"
          disabled={busy}
          onClick={() => useUI.getState().openSheet((c) => <WebDavSetup cfg={cfg} close={c} />)}
        >
          <Icon name="pencil" className="intg-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Change server or password</span>
          </span>
        </button>
      </div>
      <p className="sect-f">Keeps the newest 14 backups, one per day.</p>
      <div className="sect-b intg-end">
        <button type="button" className="lrow tap danger" onClick={forget}>
          <Icon name="trash" className="intg-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Disconnect</span>
          </span>
        </button>
      </div>
      <div style={{ height: 8 }} />
      <Button variant="plain" onClick={close}>
        Done
      </Button>
    </>
  )
}

function RestoreList({ list, close }: SheetProps & { list: readonly BackupItem[] }) {
  const [busy, setBusy] = useState<string | null>(null)
  const pick = async (b: BackupItem) => {
    setBusy(b.name)
    try {
      const text = await fetchBackup(b.name)
      const { readBackupFile } = await import('../lib/backup-media.ts')
      const read = await readBackupFile(new File([text], b.name, { type: 'application/json' }))
      close()
      await confirmBackupImport(read)
    } catch (e) {
      if (e instanceof DavError) toast(errorText(e))
      else {
        const { backupImportError } = await import('../lib/backup-media.ts')
        toast(backupImportError(e))
      }
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      <h3>Restore from a backup</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Pick one. You choose whether it replaces what is here or merges with it.
      </div>
      <Section>
        {list.map((b) => (
          <Row
            key={b.name}
            icon="clock"
            iconTint="var(--blue)"
            accessory="chevron"
            title={b.name.slice('opengym-backup-'.length, -'.json'.length)}
            subtitle={
              [
                b.workouts != null ? (b.workouts === 1 ? `${b.workouts} workout` : `${b.workouts} workouts`) : null,
                b.size ? Math.max(1, Math.round(b.size / 1024)) + ' KB' : null,
              ]
                .filter(Boolean)
                .join(' · ') || null
            }
            value={busy === b.name ? 'Loading…' : null}
            onClick={busy ? undefined : () => pick(b)}
          />
        ))}
      </Section>
      <Button variant="plain" onClick={close}>
        Cancel
      </Button>
    </>
  )
}

/** Settings → Data & backup: the way to the same sheet, with how the last backup went. */
export function WebDavRow() {
  const cfg = useWebdavConfig()
  const st = cfg && webdavStatus(cfg)
  return (
    <Row
      icon="cloud"
      iconTint="var(--blue)"
      title="Back up to WebDAV"
      subtitle={st ? st.text : 'Nextcloud or any WebDAV folder, once a day'}
      accessory="chevron"
      onClick={webdavSheet}
    />
  )
}
