/** @jsxImportSource @solidjs/web */
// The From and To dates of a custom range, for the report and CSV sheets (migration-plan.md, F-prep;
// was repeated in ReportSheet.tsx and CsvExportSheet.tsx).
import { Row } from './ui.solid.ts'
import DateField from './DateField.solid.tsx'

export interface ReportRangeDatesProps {
  from: string
  to: string
  today: string
  setFrom: (v: string) => void
  setTo: (v: string) => void
}

export default function ReportRangeDates(props: ReportRangeDatesProps) {
  return (
    <div style={{ 'margin-top': '10px' }}>
      <Row icon="calendar" title="From">
        <DateField compact value={props.from} max={props.to || props.today} onChange={props.setFrom} label="From" />
      </Row>
      <Row icon="calendar" title="To">
        <DateField compact value={props.to} min={props.from} max={props.today} onChange={props.setTo} label="To" />
      </Row>
    </div>
  )
}
