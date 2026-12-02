/** @jsxImportSource @solidjs/web */
import { For, Switch as SolidSwitch, Match, createMemo, createSignal } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sameSession, sessionSignal } from '../../data/session.solid.ts'
import { saveConfig, errorText, DavError } from '../../lib/webdav.ts'
import { runBackup, listBackups, fetchBackup, forgetWebdav, webdavView } from '../../lib/webdav-run.ts'
import { confirmBackupImport } from '../backup-restore.ts'
import { confirmSheet } from './ConfirmSheet.solid.tsx'
import { Section, Row, Switch, Button } from '../ui.solid.ts'
import Icon from '../Icon.solid.tsx'
import { createWebdavConfig, webdavStatus } from '../WebDavBackup.solid.tsx'
import { SettingsSession } from '../SettingsSession.solid.tsx'
import { WebDavSetup } from './WebDavSetup.solid.tsx'

type ConfigView = NonNullable<ReturnType<typeof webdavView>>
type BackupItem = Awaited<ReturnType<typeof listBackups>>[number]
type SheetProps = { close: () => void }

export const webdavSheet = () => openSolidSheet((close) => <WebDavSheet close={close} />)

export function WebDavSheet(props: SheetProps) {
  const account = useStore.select((s) => s.user?.id)
  return <For each={[account()]}>{() => <WebDavContent close={props.close} />}</For>
}

function WebDavContent(props: SheetProps) {
  const cfg = createWebdavConfig()
  return (
    <SolidSwitch>
      <Match when={cfg()?.foreign}>
        <WebDavForeign close={props.close} />
      </Match>
      <Match when={cfg()}>{(config) => <WebDavManage cfg={config()} close={props.close} />}</Match>
      <Match when={!cfg()}>
        <WebDavSetup close={props.close} />
      </Match>
    </SolidSwitch>
  )
}

const confirmForget = () => {
  const current = sameSession()
  confirmSheet({
    title: 'Disconnect WebDAV?',
    message: 'This device stops backing up and forgets the password. The backups already in the folder stay there.',
    confirmText: 'Disconnect',
    danger: true,
    onConfirm: () => {
      if (!current()) return
      void forgetWebdav()
      toast('Disconnected')
    },
  })
}

/* Somebody else set this device's WebDAV backup up (a shared phone or browser): nothing of this
   account goes to their folder and nothing of theirs is read back. Their address is not shown
   either. Disconnecting frees the device for a folder of this account's own. */
function WebDavForeign(props: SheetProps) {
  return (
    <>
      <div class="intg-head">
        <h3 class="intg-h">
          <Icon name="cloud" />
          <span>WebDAV backup</span>
        </h3>
        <span class="intg-pill attention">Paused</span>
      </div>
      <p class="intg-note warn" role="status">
        This backup belongs to another account
      </p>
      <p class="intg-lead">
        Someone else set it up on this device, so nothing of yours goes to their folder. Disconnect it to set up your
        own.
      </p>
      <div class="sect-b intg-end">
        <button type="button" class="lrow tap danger" onClick={confirmForget}>
          <Icon name="trash" class="intg-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Disconnect</span>
          </span>
        </button>
      </div>
      <div style={{ height: '8px' }} />
      <Button variant="plain" onClick={props.close}>
        Done
      </Button>
    </>
  )
}

const toast = (m: string) => useUI.getState().toast(m)

function WebDavManage(props: SheetProps & { cfg: ConfigView }) {
  const [busy, setBusy] = createSignal(false)
  const st = createMemo(() => webdavStatus(props.cfg))
  const host = createMemo(() => {
    try {
      return new URL(props.cfg.url).host
    } catch {
      return props.cfg.url
    }
  })
  const now = async () => {
    const current = sameSession()
    setBusy(true)
    const r = await runBackup({ manual: true, signal: sessionSignal() })
    if (!current()) return
    setBusy(false)
    toast(r.ok ? `Backed up to ${host()}` : errorText(r.error))
  }
  const restore = async () => {
    const current = sameSession()
    setBusy(true)
    let list
    try {
      list = await listBackups()
    } catch (e) {
      if (!current()) return
      setBusy(false)
      toast(errorText(e))
      return
    }
    if (!current()) return
    setBusy(false)
    if (!list.length) {
      toast('No RepLedger backups in that folder yet.')
      return
    }
    openSolidSheet((c) => (
      <SettingsSession close={c}>
        <RestoreList list={list} close={c} />
      </SettingsSession>
    ))
  }
  return (
    <>
      <div class="intg-head">
        <h3 class="intg-h">
          <Icon name="cloud" />
          <span>WebDAV backup</span>
        </h3>
        <span class={'intg-pill ' + (st().tone === 'attention' ? 'attention' : 'connected')}>
          {st().tone === 'attention' ? 'Needs attention' : 'Connected'}
        </span>
      </div>
      <p class="intg-lead" translate="no">
        {props.cfg.user ? props.cfg.user + ' · ' : ''}
        {host()}
      </p>
      <p class={'intg-note' + (st().tone === 'attention' ? ' warn' : '')} role="status">
        {st().text}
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
            checked={props.cfg.daily}
            onChange={(v) => saveConfig({ ...props.cfg, daily: v })}
          />
        </Row>
      </Section>
      <div class="sect-b">
        <button type="button" class="lrow tap" disabled={busy()} onClick={now}>
          <Icon name="share" class="intg-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Back up now</span>
          </span>
        </button>
        <button type="button" class="lrow tap" disabled={busy()} onClick={restore}>
          <Icon name="download" class="intg-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Restore from a backup</span>
          </span>
        </button>
        <button
          type="button"
          class="lrow tap"
          disabled={busy()}
          onClick={() => {
            const config = props.cfg
            openSolidSheet((c) => (
              <SettingsSession close={c}>
                <WebDavSetup cfg={config} close={c} />
              </SettingsSession>
            ))
          }}
        >
          <Icon name="pencil" class="intg-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Change server or password</span>
          </span>
        </button>
      </div>
      <p class="sect-f">Keeps the newest 14 backups, one per day.</p>
      <div class="sect-b intg-end">
        <button type="button" class="lrow tap danger" onClick={confirmForget}>
          <Icon name="trash" class="intg-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Disconnect</span>
          </span>
        </button>
      </div>
      <div style={{ height: '8px' }} />
      <Button variant="plain" onClick={props.close}>
        Done
      </Button>
    </>
  )
}

function RestoreList(props: SheetProps & { list: readonly BackupItem[] }) {
  const [busy, setBusy] = createSignal<string | null>(null)
  const pick = async (b: BackupItem) => {
    const current = sameSession()
    setBusy(b.name)
    try {
      const text = await fetchBackup(b.name)
      if (!current()) return
      const { readBackupFile } = await import('../../lib/backup-media.ts')
      const read = await readBackupFile(new File([text], b.name, { type: 'application/json' }))
      if (!current()) return
      props.close()
      await confirmBackupImport(read)
    } catch (e) {
      if (!current()) return
      if (e instanceof DavError) toast(errorText(e))
      else {
        const { backupImportError } = await import('../../lib/backup-media.ts')
        if (current()) toast(backupImportError(e))
      }
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      <h3>Restore from a backup</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Pick one. You choose whether it replaces what is here or merges with it.
      </div>
      <Section>
        <For each={props.list}>
          {(b) => (
            <Row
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
              value={busy() === b.name ? 'Loading…' : null}
              onClick={busy() ? undefined : () => pick(b)}
            />
          )}
        </For>
      </Section>
      <Button variant="plain" onClick={props.close}>
        Cancel
      </Button>
    </>
  )
}
