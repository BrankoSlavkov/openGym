import { useRef } from 'react'
import type { StoreState, StoreUser } from '../../store/useStore.ts'
import type { Nav } from './page-props.ts'
import { api } from '../../lib/api.ts'
import { DEMO } from '../../lib/demo.ts'
import { WebDavRow } from '../../components/WebDavBackup.tsx'
import { deleteWorkoutsSheet } from '../../components/DeleteWorkouts.tsx'
import { reportSheet } from '../../components/ReportSheet.tsx'
import { csvExportSheet } from '../../components/CsvExportSheet.tsx'
import { confirmSheet } from '../../sheets.tsx'
import { Section, Row } from '../../components/ui.tsx'
import { MediaRow } from './MediaRow.tsx'
import { doImport, clearMediaAfterReset } from './backup-actions.ts'

interface DataPageProps {
  user: StoreUser | null
  hasMedia: boolean
  resetAll: StoreState['resetEverything']
  toast: (msg: string) => void
  nav: Nav
  doExport: () => Promise<void>
  doExportZip: () => Promise<void>
}
// Settings → Data & backup.
export function DataPage({ user, hasMedia, resetAll, toast, nav, doExport, doExportZip }: DataPageProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  // Signed in, the empty state is pushed to the profile like any other change, so the wipe
  // reaches the server and every device that syncs with it — the dialog has to say so. The Coach
  // keeps its data outside S, in a file per profile on the server, cleared on its own. A failed
  // call must not stop the reset.
  const resetEverything = () =>
    confirmSheet({
      title: 'Reset everything?',
      message: user
        ? 'Deletes your plan, workouts, body weight, photos and videos from your profile on this server and on every signed-in device. This cannot be undone.'
        : 'Deletes your plan, workouts, body weight, photos and videos on this device. This cannot be undone.',
      confirmText: 'Delete everything',
      danger: true,
      onConfirm: () => {
        if (user) api('/api/coach/forget', { method: 'POST', body: '{}' }).catch(() => {})
        void resetAll()
        nav('/home')
        toast('All data reset')
        clearMediaAfterReset(!!user).catch(() => {})
      },
    })
  return (
    <>
      <Section title="Back up">
        <Row
          icon="share"
          iconTint="var(--blue)"
          title="Export backup (JSON)"
          subtitle={hasMedia ? 'Without photos and videos' : undefined}
          accessory="chevron"
          onClick={doExport}
          tour="data-export"
        />
        {hasMedia && (
          <Row
            icon="share"
            iconTint="var(--blue)"
            title={'Export with photos & videos (.zip)'}
            accessory="chevron"
            onClick={doExportZip}
          />
        )}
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
        {!DEMO && <WebDavRow />}
      </Section>
      <Section title="Bring data in">
        <Row
          icon="download"
          iconTint="var(--teal)"
          title="Import backup"
          accessory="chevron"
          onClick={() => fileRef.current?.click()}
          tour="data-import"
        />
      </Section>
      {hasMedia && (
        <Section>
          <MediaRow />
        </Section>
      )}
      <Section>
        {/* The log only (components/DeleteWorkouts.jsx): routines, settings and body data stay. */}
        <Row
          icon="trash"
          iconTint="var(--orange)"
          title="Delete workouts only"
          subtitle="Routines, settings and body data stay."
          accessory="chevron"
          onClick={() => deleteWorkoutsSheet({ onBackup: doExport, signedIn: !!user })}
        />
        <Row icon="trash" iconTint="var(--red)" title="Reset everything" danger onClick={resetEverything} />
      </Section>
      <input
        ref={fileRef}
        type="file"
        accept=".json,.zip,application/json,application/zip"
        style={{ display: 'none' }}
        onChange={(ev) => doImport(ev, toast)}
      />
    </>
  )
}
