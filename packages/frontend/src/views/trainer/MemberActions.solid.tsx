/** @jsxImportSource @solidjs/web */
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { createMemo } from 'solid-js'
import {
  readOps,
  type MemberDetail,
  type ProjectedRoutine,
  type ProjectedWorkout,
} from '../../components/trainer-types.ts'
import { nav } from '../../lib/nav.ts'
import { useUI } from '../../store/useUI.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import { sendTrainerOps, dropTrainerMember } from '../../data/trainer.solid.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import TrainerMember from '../../components/TrainerMember.solid.tsx'
import { AssignSheet } from '../../components/trainer-sheets/AssignSheet.solid.tsx'
import { CommentSheet } from '../../components/trainer-sheets/CommentSheet.solid.tsx'
import { WeighSheet } from '../../components/trainer-sheets/WeighSheet.solid.tsx'
import { WorkoutEditSheet } from '../../components/trainer-sheets/WorkoutEditSheet.solid.tsx'
import { WorkoutAddSheet } from '../../components/trainer-sheets/WorkoutAddSheet.solid.tsx'
import { MeasureSheet } from '../../components/trainer-sheets/MeasureSheet.solid.tsx'

// The exercises a member did lately, newest first: the quick picks when logging a workout for them.
const recentIds = (d: MemberDetail) => [
  ...new Set((d.workouts?.list || []).flatMap((w) => w.entries.map((e) => String(e.id)))),
]

export function MemberActions(props: {
  d: MemberDetail
  onBack?: () => void
  more: boolean
  older: () => void
  reload: () => void
  reloadList: () => void
}) {
  const toast = useUI.getState().toast
  const mine = createMemo(() => (props.d.grants || []).find((g) => g.kind === 'trainer'))
  const level = (cat: string) => props.d.levels?.[cat]
  const writable = (cat: string) => level(cat) === 'suggest' || level(cat) === 'apply'
  const removeRoutine = (routine: ProjectedRoutine) => {
    const member = props.d.member
    if (!member || !mine() || !writable('plans')) return
    confirmSheet({
      title: `Remove ${routine.name}?`,
      message:
        level('plans') === 'apply'
          ? `${member.name} can undo it from their side.`
          : `${member.name} gets it as a suggestion.`,
      confirmText: 'Remove',
      danger: true,
      onConfirm: () =>
        sendTrainerOps({ memberId: member.id, ops: [{ op: 'routine.remove', id: routine.id }] })
          .then((result) => {
            toast(readOps(result).applied ? 'Removed' : `Sent. ${member.name} decides.`)
            props.reload()
          })
          .catch((e) => toast(trainerError(e))),
    })
  }
  const disconnect = () => {
    const member = props.d.member
    const grant = mine()
    if (!member || !grant) return
    confirmSheet({
      title: `Disconnect ${member.name}?`,
      message: 'You stop seeing anything at once. What you assigned stays theirs.',
      confirmText: 'Disconnect',
      danger: true,
      onConfirm: () =>
        dropTrainerMember({ id: grant.id })
          .then(() => {
            toast('Disconnected')
            props.reloadList()
            nav('/trainer', { replace: true })
          })
          .catch((e) => toast(trainerError(e))),
    })
  }
  const comment = (workout: ProjectedWorkout) => {
    const member = props.d.member
    if (member && mine() && level('workouts') !== 'off')
      openSolidSheet((close) => <CommentSheet member={member} workout={workout} close={close} done={props.reload} />)
  }
  const assign = () => {
    const { member, levels = {} } = props.d
    if (member && mine() && writable('plans'))
      openSolidSheet((close) => <AssignSheet members={[{ member, levels }]} close={close} done={props.reload} />)
  }
  const weigh = () => {
    const { member, unit } = props.d
    const access = level('bodyweight')
    if (member && mine() && writable('bodyweight'))
      openSolidSheet((close) => (
        <WeighSheet member={member} unit={unit} level={access} close={close} done={props.reload} />
      ))
  }
  const edit = (workout: ProjectedWorkout) => {
    const { member, unit, customEx } = props.d
    const access = level('workouts')
    if (member && mine() && writable('workouts'))
      openSolidSheet((close) => (
        <WorkoutEditSheet
          member={member}
          workout={workout}
          customEx={customEx}
          unit={unit}
          level={access}
          close={close}
          done={props.reload}
        />
      ))
  }
  const log = () => {
    const { member, unit, customEx } = props.d
    const access = level('workouts')
    if (!member || !mine() || !writable('workouts')) return
    const recent = recentIds(props.d)
    openSolidSheet((close) => (
      <WorkoutAddSheet
        member={member}
        recent={recent}
        customEx={customEx}
        unit={unit}
        level={access}
        close={close}
        done={props.reload}
      />
    ))
  }
  const measure = () => {
    const member = props.d.member
    const access = level('measurements')
    if (member && mine() && writable('measurements'))
      openSolidSheet((close) => <MeasureSheet member={member} level={access} close={close} done={props.reload} />)
  }
  return (
    <TrainerMember
      d={props.d}
      onBack={props.onBack}
      more={props.more}
      onMore={props.older}
      onComment={mine() && level('workouts') !== 'off' ? comment : null}
      onAssign={mine() && writable('plans') ? assign : null}
      onWeigh={mine() && writable('bodyweight') ? weigh : null}
      onEdit={mine() && writable('workouts') ? edit : null}
      onLog={mine() && writable('workouts') ? log : null}
      onMeasure={mine() && writable('measurements') ? measure : null}
      onRemoveRoutine={mine() && writable('plans') ? removeRoutine : null}
      onDisconnect={mine() ? disconnect : null}
    />
  )
}
