/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, onSettled } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { fmtAgo } from '../lib/format.ts'
import { loadConfig, onConfigChange, errorText } from '../lib/webdav.ts'
import { currentOwner, claimWebdav, webdavView } from '../lib/webdav-run.ts'
import { Row } from './ui.solid.ts'
import { withSettingsSheets } from './sheets/settings-sheets-lazy.ts'
import { sameSession } from '../data/session.solid.ts'

type ConfigView = NonNullable<ReturnType<typeof webdavView>>

/** This device's WebDAV settings, with `foreign` while another account than the one active set them up. */
export function createWebdavConfig() {
  const [cfg, setCfg] = createSignal(() => loadConfig())
  onSettled(() => {
    const dispose = onConfigChange(setCfg)
    setCfg(loadConfig())
    return dispose
  })
  const owner = useStore.select(currentOwner)
  // Settings from before they had an owner become the active account's (lib/webdav-run.js).
  createEffect(owner, (owner) => {
    if (owner) claimWebdav(owner)
  })
  return createMemo(() => webdavView(cfg(), owner()))
}

/** The line a row or a card shows about the last backup. */
export function webdavStatus(cfg: ConfigView) {
  if (cfg.foreign) return { tone: 'attention', text: 'This backup belongs to another account' }
  if (cfg.last && !cfg.last.ok) return { tone: 'attention', text: errorText({ code: cfg.last.msg }) }
  if (cfg.lastOk) return { tone: 'ok', text: `Last backup ${fmtAgo(cfg.lastOk)}` }
  return { tone: 'ok', text: 'No backup yet' }
}

/** Settings → Data & backup: the way to the same sheet, with how the last backup went. */
export function WebDavRow() {
  const cfg = createWebdavConfig()
  const st = createMemo(() => {
    const config = cfg()
    return config && webdavStatus(config)
  })
  return (
    <Row
      icon="cloud"
      iconTint="var(--blue)"
      title="Back up to WebDAV"
      subtitle={st()?.text ?? 'Nextcloud or any WebDAV folder, once a day'}
      accessory="chevron"
      onClick={() => {
        const current = sameSession()
        withSettingsSheets((sheets) => {
          if (current()) sheets.webdavSheet()
        })
      }}
    />
  )
}
