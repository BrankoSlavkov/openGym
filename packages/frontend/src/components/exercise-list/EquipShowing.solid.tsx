/** @jsxImportSource @solidjs/web */
// Above an exercise list filtered by the active gym (the Library, the muscle explorer; Solid,
// migration-plan.md C2): which gym it shows, and a chip that switches to all equipment and back.
import Icon from '../Icon.solid.tsx'

export default function EquipShowing(props: { name: string; showAll: boolean; onToggle: () => void }) {
  return (
    <div class="small dim row" style={{ margin: '-4px 2px 10px', gap: '6px', 'align-items': 'center' }}>
      <Icon name="kettlebell" style={{ 'font-size': 'var(--fs-footnote)' }} />
      {props.showAll ? 'Showing all equipment' : `Showing what you have in "${props.name}"`}
      <button
        class="chip nocap"
        style={{ 'margin-inline-start': 'auto', padding: '3px 10px', 'font-size': 'var(--fs-caption)' }}
        onClick={() => props.onToggle()}
      >
        {props.showAll ? `Filter by "${props.name}"` : 'Show all equipment'}
      </button>
    </div>
  )
}
