/** @jsxImportSource @solidjs/web */
// Which gym a list belongs to (#808, lib/gym-inventory.ts), and "Copy from" another gym's: the Solid
// side of GymOfList.tsx (migration-plan.md, B1; the rules both use are in gym-list-core.ts). Shown
// only with gyms set up; `exId` narrows the copy to that exercise's machine stack.
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { activeGym, gymLabel } from '../../../lib/gym-inventory.ts'
import type { EquipProfile } from '../../../lib/domain-types.ts'
import Icon from '../../Icon.solid.tsx'
import { confirmSheet } from '../ConfirmSheet.solid.tsx'
import { menuSheet } from '../MenuSheet.solid.tsx'
import { copyConfirmText, copyListFrom, copySources, type InventoryKind } from './gym-list-core.ts'

export default function GymOfList(props: { kind: InventoryKind; exId?: string | null }) {
  const st = useStore.select((s) => s.S)
  const gym = createMemo(() => activeGym(st()))
  const others = createMemo(() => {
    const g = gym()
    return g ? copySources(st(), g, props.exId ?? null) : []
  })
  const copy = (from: EquipProfile) => {
    const g = gym()
    if (!g) return
    confirmSheet({ ...copyConfirmText(from, g), onConfirm: () => copyListFrom(from, props.kind, props.exId ?? null) })
  }
  const pick = () => {
    const list = others()
    if (list.length === 1 && list[0]) copy(list[0])
    else
      menuSheet({
        title: 'Copy from',
        items: list.map((o) => ({ icon: 'house', label: gymLabel(o), onClick: () => copy(o) })),
      })
  }
  return (
    <Show when={gym()}>
      {(g) => (
        <div class="row between gym-of-list" style={{ gap: '8px', 'margin-bottom': '10px' }}>
          <span class="small muted">
            <Icon name="house" /> {`At ${gymLabel(g())}`}
          </span>
          <Show when={others().length > 0}>
            <button type="button" class="chip nocap" onClick={pick}>
              {others().length === 1 ? `Copy from ${gymLabel(others()[0])}` : 'Copy from'}
            </button>
          </Show>
        </div>
      )}
    </Show>
  )
}
