/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { nav } from '../../lib/nav.ts'
import { DEMO } from '../../lib/demo.ts'
import { referencedFiles } from '../../lib/media-refs.ts'
import { WebDavRow } from '../../components/WebDavBackup.solid.tsx'
import { reportSheet, csvExportSheet, deleteWorkoutsSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { Section, Row } from '../../components/ui.solid.ts'
import { MediaRow } from './MediaRow.solid.tsx'
import { doExport, doExportZip } from './backup-actions.ts'
import { doImport, clearMediaAfterReset } from './data-actions.ts'
import { forgetCoachData } from '../../data/settings.solid.ts'
import { sameSession } from '../../data/session.solid.ts'

// Settings → Data & backup.
export default function DataPage() {
  const signedIn = useStore.select((s) => !!s.user)
  const hasMedia = useStore.select((s) => referencedFiles(s.S).length > 0)
  const { resetEverything: resetAll } = useStore.getState()
  const toast = useUI.getState().toast
  const exportJSON = () => doExport(toast)
  let file: HTMLInputElement | undefined
  // Signed in, the empty state is pushed to the profile like any other change, so the wipe
  // reaches the server and every device that syncs with it — the dialog has to say so. The Coach
  // keeps its data outside S, in a file per profile on the server, cleared on its own. A failed
  // call must not stop the reset.
  const resetEverything = () => {
    const current = sameSession()
    const remote = signedIn()
    confirmSheet({
      title: 'Reset everything?',
      message: remote
        ? 'Deletes your plan, workouts, body weight, photos and videos from your profile on this server and on every signed-in device. This cannot be undone.'
        : 'Deletes your plan, workouts, body weight, photos and videos on this device. This cannot be undone.',
      confirmText: 'Delete everything',
      danger: true,
      onConfirm: () => {
        if (!current()) return
        if (remote) void forgetCoachData().catch(() => {})
        void resetAll()
        nav('/home')
        toast('All data reset')
        clearMediaAfterReset(remote).catch(() => {})
      },
    })
  }
  return (
    <>
      <Section title="Back up">
        <Row
          icon="share"
          iconTint="var(--blue)"
          title="Export backup (JSON)"
          subtitle={hasMedia() ? 'Without photos and videos' : undefined}
          accessory="chevron"
          onClick={exportJSON}
          tour="data-export"
        />
        <Show when={hasMedia()}>
          <Row
            icon="share"
            iconTint="var(--blue)"
            title={'Export with photos & videos (.zip)'}
            accessory="chevron"
            onClick={() => doExportZip(toast, sameSession())}
          />
        </Show>
        <Row
          icon="note"
          iconTint="var(--green)"
          title="Performance report (PDF)"
          subtitle="Charts, totals and every workout of the last days or weeks."
          accessory="chevron"
          onClick={reportSheet}
        />
        {/* One row per set for spreadsheets (#647). */}
        <Row
          icon="share"
          iconTint="var(--green)"
          title="Export as spreadsheet (CSV)"
          subtitle="Workouts, body weight and measurements"
          accessory="chevron"
          onClick={csvExportSheet}
          tour="data-csv"
        />
        {/* A daily copy in a WebDAV folder of your own (#582). */}
        <Show when={!DEMO}>
          <WebDavRow />
        </Show>
      </Section>
      <Section title="Bring data in">
        <Row
          icon="download"
          iconTint="var(--teal)"
          title="Import backup"
          accessory="chevron"
          onClick={() => file?.click()}
          tour="data-import"
        />
      </Section>
      <Show when={hasMedia()}>
        <Section>
          <MediaRow />
        </Section>
      </Show>
      <Section>
        {/* The log only (components/DeleteWorkouts.jsx): routines, settings and body data stay. */}
        <Row
          icon="trash"
          iconTint="var(--orange)"
          title="Delete workouts only"
          subtitle="Routines, settings and body data stay."
          accessory="chevron"
          onClick={() => deleteWorkoutsSheet({ onBackup: exportJSON, signedIn: signedIn() })}
        />
        <Row icon="trash" iconTint="var(--red)" title="Reset everything" danger onClick={resetEverything} />
      </Section>
      <input
        ref={(el) => (file = el)}
        type="file"
        accept=".json,.zip,application/json,application/zip"
        style={{ display: 'none' }}
        onChange={(ev) => doImport(ev.currentTarget, toast)}
      />
    </>
  )
}
