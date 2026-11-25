import { useUI } from '../../store/useUI.ts'
import { api } from '../../lib/api.ts'
import { confirmSheet } from '../../sheets.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import type { Close, TrainerRolesInfo } from './types.ts'

// Trainers and gyms (TRAINERS=on): the roles a profile has, and the free-trainer switch.
interface TrainerRolesProps {
  id: string
  name: string
  roles: TrainerRolesInfo
  grants?: number
  onChanged: () => void
  close: Close
}
export default function TrainerRoles({ id, name, roles, grants, onChanged, close }: TrainerRolesProps) {
  const toast = useUI((s) => s.toast)
  const setFree = (free: boolean) =>
    api('/api/admin/user/trainer', { method: 'POST', body: JSON.stringify({ id, free }) })
      .then(() => {
        toast(free ? name + ' can train people now' : name + ' is no longer a free trainer')
        onChanged()
        close()
      })
      .catch((e) => toast(e.message))
  return (
    <>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', margin: '12px 0 4px' }}>
        {roles.freeTrainer && <span {...sx('adm-pill', ...pill('acc'))}>free trainer</span>}
        {roles.staff.map((s) => (
          <span key={s.gymId + s.role} {...sx('adm-pill', ...pill())}>
            {s.role === 'lead' ? 'gym lead' : 'trainer'}
          </span>
        ))}
        {roles.memberOf.length > 0 && (
          <span {...sx('adm-pill', ...pill())}>
            member of {roles.memberOf.length} gym{roles.memberOf.length > 1 ? 's' : ''}
          </span>
        )}
        <span {...sx('adm-pill', ...pill())}>shares with {grants || 0}</span>
      </div>
      <button
        className="btn"
        style={{ margin: '8px 0 4px' }}
        onClick={() =>
          roles.freeTrainer
            ? confirmSheet({
                title: 'Stop ' + name + ' training freely?',
                message: 'Their private members are paused at once. Gym trainer roles stay.',
                confirmText: 'Stop',
                danger: true,
                onConfirm: () => setFree(false),
              })
            : setFree(true)
        }
      >
        {roles.freeTrainer ? 'Remove free trainer' : 'Allow as free trainer'}
      </button>
      <div {...sx(null, adm.hint)}>
        A free trainer works without a gym, like a personal trainer. People still decide what they share.
      </div>
    </>
  )
}
