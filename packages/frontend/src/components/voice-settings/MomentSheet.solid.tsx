/** @jsxImportSource @solidjs/web */
import type { CueMoment } from '../../lib/domain-types.ts'
import { MOMENT_COPY } from '../../lib/voice-styles.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { SettingsSession } from '../SettingsSession.solid.tsx'
import { Button } from '../ui.solid.ts'
import { MomentLines } from './MomentLines.solid.tsx'
import { MomentClips } from './MomentClips.solid.tsx'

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
  openSolidSheet((close) => (
    <SettingsSession close={close}>
      <MomentSheet moment={moment} close={close} />
    </SettingsSession>
  ))
