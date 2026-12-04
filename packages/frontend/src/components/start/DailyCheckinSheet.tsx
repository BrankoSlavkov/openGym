// The daily-form check-in as a sheet, before a workout starts (lib/daily-form.ts; migration-plan.md,
// B8). It closes, then hands the answers back; the start flow (start-flow.ts) stores them and starts.
import { openSheet } from '../../shell/open-sheet.ts'
import type { DailyFormLighter } from '../../lib/domain-types.ts'
import DailyCheckin from '../DailyCheckin.tsx'
import type { Answers } from '../daily-checkin-core.ts'

export interface DailyCheckinOptions {
  /** Which ways of going lighter this session can take. */
  lighter: readonly DailyFormLighter[]
  onDone: (result: { form: Answers; lighter: DailyFormLighter | null }) => void
  onSkip: () => void
}

export const dailyCheckinSheet = (opts: DailyCheckinOptions) =>
  openSheet((close) => (
    <DailyCheckin
      lighter={opts.lighter}
      onDone={(result) => {
        close()
        opts.onDone(result)
      }}
      onSkip={() => {
        close()
        opts.onSkip()
      }}
    />
  ))
