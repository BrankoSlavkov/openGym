/** @jsxImportSource @solidjs/web */
import { Show, For } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { setAdminTrainer } from '../../data/admin.solid.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import type { Close, TrainerRolesInfo } from './types.ts'

// Trainers and gyms (TRAINERS=on): the roles a profile has, and the free-trainer switch.
interface TrainerRolesProps {
  id: string
  isCurrent: () => boolean
  name: string
  roles: TrainerRolesInfo
  grants?: number
  onChanged: () => void
  close: Close
}
export default function TrainerRoles(props: TrainerRolesProps) {
  const toast = useUI.getState().toast
  const setFree = (free: boolean) =>
    props.isCurrent() &&
    setAdminTrainer({ id: props.id, free })
      .then(() => {
        toast(free ? props.name + ' can train people now' : props.name + ' is no longer a free trainer')
        props.onChanged()
        props.close()
      })
      .catch((e) => toast(e.message))
  return (
    <>
      <div class="row" style={{ gap: '6px', 'flex-wrap': 'wrap', margin: '12px 0 4px' }}>
        <Show when={props.roles.freeTrainer}>
          <span {...sx('adm-pill', ...pill('acc'))}>free trainer</span>
        </Show>
        <For each={props.roles.staff} keyed={(s) => s.gymId + s.role}>
          {(s) => <span {...sx('adm-pill', ...pill())}>{s().role === 'lead' ? 'gym lead' : 'trainer'}</span>}
        </For>
        <Show when={props.roles.memberOf.length > 0}>
          <span {...sx('adm-pill', ...pill())}>
            member of {props.roles.memberOf.length} gym{props.roles.memberOf.length > 1 ? 's' : ''}
          </span>
        </Show>
        <span {...sx('adm-pill', ...pill())}>shares with {props.grants || 0}</span>
      </div>
      <button
        class="btn"
        style={{ margin: '8px 0 4px' }}
        onClick={() =>
          props.roles.freeTrainer
            ? confirmSheet({
                title: 'Stop ' + props.name + ' training freely?',
                message: 'Their private members are paused at once. Gym trainer roles stay.',
                confirmText: 'Stop',
                danger: true,
                onConfirm: () => setFree(false),
              })
            : setFree(true)
        }
      >
        {props.roles.freeTrainer ? 'Remove free trainer' : 'Allow as free trainer'}
      </button>
      <div {...sx(null, adm.hint)}>
        A free trainer works without a gym, like a personal trainer. People still decide what they share.
      </div>
    </>
  )
}
