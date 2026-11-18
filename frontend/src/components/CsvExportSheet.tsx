// "Export as spreadsheet (CSV)" (#647): pick a stretch of days, then the workouts (one row per
// set) or body weight and measurements (one row per day) as a CSV file (lib/export-csv.js). The
// phone hands the file to the share sheet, the browser downloads it, the same way the JSON backup goes.
import { useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, fmtDate } from '../lib/format.ts'
import { reportRange } from '../lib/report.ts'
import { workoutsCSV, bodyCSV, csvCounts } from '../lib/export-csv.ts'

import { Button, Segmented, Row } from './ui.tsx'
import DateField from './DateField.tsx'

/** Save a text file: the share sheet on the phone (WKWebView can't download a blob), a download on the web. */
async function saveCSV(text: string, name: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}

export function CsvExportSheet({ close }: { close: () => void }) {
  const S = useStore((s) => s.S)
  const toast = useUI((s) => s.toast)
  const today = todayISO()
  const [range, setRange] = useState('all')
  const [from, setFrom] = useState(() => reportRange('4w', { today }).from)
  const [to, setTo] = useState(today)
  // "All" is no range at all, so a first workout from years ago is in without picking a date.
  const r = range === 'all' ? { from: null, to: null } : reportRange(range, { from, to, today })
  const counts = csvCounts(S, r)
  const save = async (kind: 'body' | 'workouts') => {
    const st = useStore.getState().S
    const text = kind === 'body' ? bodyCSV(st, r) : workoutsCSV(st, r)
    const name = 'opengym-' + (kind === 'body' ? 'body' : 'workouts') + '-' + today + '.csv'
    close()
    try {
      await saveCSV(text, name)
      toast?.('CSV exported')
    } catch {
      /* share sheet dismissed */
    }
  }
  return (
    <>
      <h3>Export as spreadsheet (CSV)</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        One row per set, for Excel, Sheets, your coach or another app. openGym reads it back too.
      </div>
      <Segmented
        value={range}
        onChange={setRange}
        options={[
          { value: 'all', label: 'All' },
          { value: '3m', label: '3 months' },
          { value: '4w', label: '4 weeks' },
          { value: 'custom', label: 'Custom' },
        ]}
      />
      {range === 'custom' && (
        <div style={{ marginTop: 10 }}>
          <Row icon="calendar" title="From">
            <DateField compact value={from} max={to || today} onChange={setFrom} label="From" />
          </Row>
          <Row icon="calendar" title="To">
            <DateField compact value={to} min={from} max={today} onChange={setTo} label="To" />
          </Row>
        </div>
      )}
      <div className="small dim" style={{ margin: '10px 2px 14px' }} data-csv-summary>
        {range === 'all'
          ? 'All'
          : r.from === r.to
            ? fmtDate(r.from, true, true)
            : fmtDate(r.from, false, true) + ' – ' + fmtDate(r.to, false, true)}
      </div>
      {/* Each file says what it holds: sets don't go into the body file, weigh-ins don't go into the workouts one. */}
      <Button variant="primary" icon="share" onClick={() => save('workouts')}>
        Workouts (CSV)
      </Button>
      <div className="small dim" style={{ margin: '4px 2px 12px' }} data-csv-count="workouts">
        {(counts.workouts === 1 ? `${counts.workouts} workout` : `${counts.workouts} workouts`) +
          ' · ' +
          (counts.sets === 1 ? `${counts.sets} set` : `${counts.sets} sets`)}
      </div>
      <Button icon="share" onClick={() => save('body')}>
        {'Body weight & measurements (CSV)'}
      </Button>
      <div className="small dim" style={{ margin: '4px 2px 0' }} data-csv-count="body">
        {(counts.weighIns === 1 ? `${counts.weighIns} weigh-in` : `${counts.weighIns} weigh-ins`) +
          (counts.measurements
            ? ' · ' +
              (counts.measurements === 1 ? `${counts.measurements} measurement` : `${counts.measurements} measurements`)
            : '')}
      </div>
    </>
  )
}

export const csvExportSheet = () => useUI.getState().openSheet((close: () => void) => <CsvExportSheet close={close} />)
