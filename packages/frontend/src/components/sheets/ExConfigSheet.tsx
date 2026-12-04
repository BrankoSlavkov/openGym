// An exercise's settings in a routine, a workout or freestyle: sets, reps, weight, rests, warm-ups,
// the set type, the gear and the progression rule (migration-plan.md, B7; was ExConfigSheet.tsx).
// The state and save are ex-config/create-ex-config.ts, the slot it saves ex-config/config-save.ts;
// everything that decides what is lifted next stays in lib/ (progression, warm-up ramp, targets).
import { Show } from 'solid-js'
import type { SlotCfg } from '../../lib/history.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { openSheet } from '../../shell/open-sheet.ts'
import WarmupConfig from '../WarmupConfig.tsx'
import ProgressionFields from './config/ProgressionFields.tsx'
import { profileRule } from '../../lib/progression.ts'
import type { Freestyle } from './config/progression-core.ts'
import BackupsRow from './ex-config/BackupsRow.tsx'
import BodyRows from './ex-config/BodyRows.tsx'
import BwFields from './ex-config/BwFields.tsx'
import ConfigEnd from './ex-config/ConfigEnd.tsx'
import ConfigHead from './ex-config/ConfigHead.tsx'
import { createExConfig, type ExConfigSetup } from './ex-config/create-ex-config.ts'
import GearFields from './ex-config/GearFields.tsx'
import MainFields from './ex-config/MainFields.tsx'
import PyramidFields from './ex-config/PyramidFields.tsx'
import RestRows from './ex-config/RestRows.tsx'
import SetTypeFields from './ex-config/SetTypeFields.tsx'
import type { Ex } from './shared/store.ts'

interface ExConfigProps {
  setup: ExConfigSetup
  onDelete?: (() => void) | null
  onReplace?: (() => void) | null
  saveLabel: string
  backupsEditable: boolean
}

function ExConfig(props: ExConfigProps) {
  const m = createExConfig(props.setup)
  const close = () => props.setup.close()
  const restPause = () => m.c().intensifier?.type === 'restpause'
  return (
    <>
      <ConfigHead m={m} />
      <MainFields m={m} />
      <Show when={m.pyramid()}>
        <PyramidFields m={m} />
      </Show>
      <Show when={restPause()}>
        <div class="small dim" style={{ 'margin-top': '-10px', 'margin-bottom': '18px' }}>
          Rest-pause always trains as one warm-up set at this rep count, then one rest-pause work set. "Sets" isn’t used
          here.
        </div>
      </Show>
      {/* Planned warm-ups: the session used to start at the work weight and you added every warm-up by
        hand, every time. Rest-pause is excluded because it builds its own warm-up row, and cardio
        because an interval plan has no load to ramp. */}
      <Show when={!m.cardio() && !restPause()}>
        <WarmupConfig st={m.st()} ex={m.ex} c={m.c()} setC={m.setC} />
      </Show>
      <Show when={m.mode() === 'time' && !m.bw()}>
        <div class="small dim" style={{ 'margin-bottom': '18px' }}>
          A timer runs while you hold the set. Leave the weight at 0 for bodyweight holds.
        </div>
      </Show>
      <RestRows m={m} />
      <Show when={props.backupsEditable}>
        <BackupsRow m={m} />
      </Show>
      <Show when={!m.cardio()}>
        <BodyRows m={m} />
      </Show>
      <Show when={m.bw()}>
        <BwFields m={m} />
      </Show>
      {/* A pyramid already shapes every set; a drop-set or rest-pause would reshape them again. */}
      <Show when={m.mode() === 'reps' && !m.pyramid()}>
        <SetTypeFields m={m} />
      </Show>
      <GearFields m={m} />
      <Show
        when={!m.pyramid()}
        fallback={
          <div class="small dim" style={{ 'margin-bottom': '18px' }}>
            Weight is up to you: pyramid sets are not progressed automatically.
          </div>
        }
      >
        <ProgressionFields
          ex={m.ex}
          mode={m.mode()}
          c={m.c()}
          setC={m.setC}
          routine={m.routine}
          unit={m.st().unit}
          perSide={m.perSide()}
          bw={m.bw()}
          fallback={profileRule(m.st())}
          freestyle={m.routine ? false : m.freestyle}
        />
      </Show>
      <ConfigEnd
        m={m}
        saveLabel={props.saveLabel}
        close={close}
        onReplace={props.onReplace}
        onDelete={props.onDelete}
      />
    </>
  )
}

// `opts.backups`: the routine editor's sheet, where the slot's planned substitutes are picked.
export const exConfigSheet = (
  ex: Ex,
  existing: SlotCfg | null | undefined,
  onSave: (cfg: SlotCfg) => void,
  onDelete?: (() => void) | null,
  routine?: Routine | null,
  initial?: SlotCfg | null,
  onReplace?: (() => void) | null,
  saveLabel?: string,
  opts: { backups?: boolean; freestyle?: Freestyle | null } = {},
) =>
  openSheet((close) => (
    <ExConfig
      setup={{
        ex,
        existing,
        initial,
        routine,
        onSave,
        close,
        freestyle: opts.freestyle === 'add' || opts.freestyle === 'edit' ? opts.freestyle : false,
      }}
      onDelete={onDelete}
      onReplace={onReplace}
      saveLabel={saveLabel || (existing ? 'Save' : 'Add to routine')}
      backupsEditable={!!opts.backups}
    />
  ))
