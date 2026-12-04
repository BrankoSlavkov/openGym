import type { CueMoment } from '../../lib/domain-types.ts'
import { MOMENT_COPY } from '../../lib/voice-styles.ts'
import { openSheet } from '../../shell/open-sheet.ts'
import { SettingsSession } from '../SettingsSession.tsx'
import { Button } from '../ui.ts'
import { MomentLines } from './MomentLines.tsx'
import { MomentClips } from './MomentClips.tsx'

function MomentSheet(props: { moment: CueMoment } & { close: () => void }) {
  return (
    <>
      <h3>{MOMENT_COPY[props.moment]}</h3>
      <MomentLines moment={props.moment} />
      <MomentClips moment={props.moment} />
      <div style={{ height: '14px' }} />
      <Button variant="primary" onClick={props.close}>
        Done
      </Button>
    </>
  )
}
export const momentSheet = (moment: CueMoment) =>
  openSheet((close) => (
    <SettingsSession close={close}>
      <MomentSheet moment={moment} close={close} />
    </SettingsSession>
  ))
