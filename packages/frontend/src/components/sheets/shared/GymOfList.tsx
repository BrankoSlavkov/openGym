import { useStore } from '../../../store/useStore.ts'
import { activeGym, gymLabel } from '../../../lib/gym-inventory.ts'
import Icon from '../../Icon.tsx'
import type { EquipProfile } from '../../../lib/domain-types.ts'
import { confirmSheet } from '../ConfirmSheet.tsx'
import { menuSheet } from '../MenuSheet.tsx'
import { copyConfirmText, copyListFrom, copySources, type InventoryKind } from './gym-list-core.ts'

// Which gym a list belongs to (#808, lib/gym-inventory.ts), and "Copy from" another gym's. Shown
// only with gyms set up; without them the lists are simply yours. `exId` narrows the copy to that
// exercise's machine stack, offered only from a gym that has one. (The Solid side: GymOfList.solid.tsx.)
interface GymOfListProps {
  kind: InventoryKind
  /** Narrows "Copy from" to this exercise's machine stack. */
  exId?: string | null
}
export function GymOfList({ kind, exId = null }: GymOfListProps) {
  const S = useStore((s) => s.S)
  const gym = activeGym(S)
  if (!gym) return null
  const others = copySources(S, gym, exId)
  const copy = (from: EquipProfile) =>
    confirmSheet({ ...copyConfirmText(from, gym), onConfirm: () => copyListFrom(from, kind, exId) })
  const pick = () =>
    others.length === 1 && others[0]
      ? copy(others[0])
      : menuSheet({
          title: 'Copy from',
          items: others.map((o) => ({ icon: 'house', label: gymLabel(o), onClick: () => copy(o) })),
        })
  return (
    <div className="row between gym-of-list" style={{ gap: 8, marginBottom: 10 }}>
      <span className="small muted">
        <Icon name="house" /> {`At ${gymLabel(gym)}`}
      </span>
      {others.length > 0 && (
        <button type="button" className="chip nocap" onClick={pick}>
          {others.length === 1 ? `Copy from ${gymLabel(others[0])}` : 'Copy from'}
        </button>
      )}
    </div>
  )
}
