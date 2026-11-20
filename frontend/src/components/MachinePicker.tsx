// "Which machines does your gym have?" (#923): the machine cards of an equipment profile, and the
// one-tap "Not at my gym" that builds the same list while you use the app. The rules live in
// lib/machine-kinds.js; this is only how they are shown.
import { componentStyles } from './MachinePicker.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './MachinePicker.styles.ts'
import { useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { exerciseNameText } from '../lib/format.ts'
import {
  MACHINE_GROUPS,
  MACHINE_KINDS,
  KIND_IDS,
  KIND_BY_ID,
  KIND_COUNT,
  searchKinds,
  withoutKind,
  removableKind,
} from '../lib/machine-kinds.ts'
import type { MachineEx, MachineProfile } from '../lib/machine-kinds.ts'
import type { EquipProfile } from '../lib/domain-types.ts'
import Icon from './Icon.tsx'
import { Button, SearchField } from './ui.tsx'

/** An exercise the "Not at my gym" button reads: its machine and its name. */
export type NotHereEx = MachineEx & NonNullable<Parameters<typeof exerciseNameText>[0]>

export interface MachinePickerOptions {
  gymName?: string
  /** The kind ids ticked when the sheet opens. */
  initial: readonly string[]
  onDone: (kinds: string[]) => void
}
interface MachinePickerProps extends MachinePickerOptions {
  close: () => void
}

function MachinePicker({ gymName, initial, onDone, close }: MachinePickerProps) {
  const [on, setOn] = useState(() => new Set<string>(initial))
  const [q, setQ] = useState('')
  const shown = new Set(searchKinds(q).map((k) => k.id))
  const toggle = (id: string) =>
    setOn((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  const setGroup = (ids: readonly string[], v: boolean) =>
    setOn((s) => {
      const n = new Set(s)
      ids.forEach((id) => (v ? n.add(id) : n.delete(id)))
      return n
    })
  const everything = on.size === KIND_IDS.length
  const save = () => {
    onDone(KIND_IDS.filter((id) => on.has(id)))
    close()
  }
  return (
    <>
      <h3>{gymName ? `Which machines does ${gymName} have?` : 'Which machines does your gym have?'}</h3>
      <p className="small dim" style={{ margin: '0 0 12px' }}>
        Tap the ones that are there. The rest stop turning up in the picker, swaps, plans and the Coach.
      </p>
      <div className="picker-search mk-search">
        <SearchField
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onClear={() => setQ('')}
          placeholder="Search machines, like leg press or LP"
          aria-label="Search machines"
        />
      </div>
      <div className="row" style={{ gap: 8, margin: '10px 0 2px' }}>
        <span className="small dim" role="status" style={{ flex: 1 }}>
          {`${on.size} of ${KIND_IDS.length} picked`}
        </span>
        <Button size="sm" variant="ghost" onClick={() => setOn(new Set(everything ? [] : KIND_IDS))}>
          {everything ? 'Clear all' : 'Pick all'}
        </Button>
      </div>
      {MACHINE_GROUPS.map((g) => {
        const kinds = MACHINE_KINDS.filter((k) => k.group === g.id && shown.has(k.id))
        if (!kinds.length) return null
        const ids = kinds.map((k) => k.id)
        const all = ids.every((id) => on.has(id)),
          none = !ids.some((id) => on.has(id))
        return (
          <section key={g.id} aria-label={g.label()}>
            <div className={'mk-gh ' + stylex.props(componentStyles.mkGh).className}>
              <h4 className="sec">{g.label()}</h4>
              <button
                type="button"
                className={'mk-gb ' + stylex.props(styles.mkGb).className}
                disabled={all}
                onClick={() => setGroup(ids, true)}
                aria-label={`All of ${g.label()}`}
              >
                All
              </button>
              <button
                type="button"
                className={'mk-gb ' + stylex.props(styles.mkGb).className}
                disabled={none}
                onClick={() => setGroup(ids, false)}
                aria-label={`None of ${g.label()}`}
              >
                None
              </button>
            </div>
            <div className={'mk-grid ' + stylex.props(styles.mkGrid).className}>
              {kinds.map((k) => {
                const isOn = on.has(k.id)
                return (
                  <button
                    key={k.id}
                    type="button"
                    className={'mk-card' + (isOn ? ' on' : '')}
                    aria-pressed={isOn}
                    onClick={() => toggle(k.id)}
                  >
                    <span className="mk-ic" aria-hidden="true">
                      <Icon name={k.icon} />
                    </span>
                    <span className={'mk-tx ' + stylex.props(styles.mkTx).className}>
                      <span className={'mk-n ' + stylex.props(styles.mkN).className}>{k.label()}</span>
                      <span className={'mk-c ' + stylex.props(styles.mkC).className}>
                        {(KIND_COUNT[k.id] || 0) === 1
                          ? `${KIND_COUNT[k.id] || 0} exercise`
                          : `${KIND_COUNT[k.id] || 0} exercises`}
                      </span>
                    </span>
                    <span className="mk-ck" aria-hidden="true">
                      {isOn && <Icon name="check" />}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
      {!shown.size && <div className="empty">No machine by that name. “All other machines” has the odd ones.</div>}
      <div className="mk-foot">
        <Button variant="primary" onClick={save}>
          Save
        </Button>
      </div>
    </>
  )
}

/** Opens the machine cards. `onDone(kinds)` gets the ticked kind ids (none ticked = no machines). */
export const machinePickerSheet = ({ gymName, initial, onDone }: MachinePickerOptions) =>
  useUI
    .getState()
    .openSheet((close) => <MachinePicker gymName={gymName} initial={initial} onDone={onDone} close={close} />)

/**
 * "Not at my gym": takes the exercise's machine out of profile `profileId`, with Undo. The undo
 * puts back exactly the two fields it changed (the machine list and the machine equipment values).
 */
function notAtMyGym(profileId: string, ex: NotHereEx): boolean {
  const st = useStore.getState()
  const p = (st.S.equipProfiles || []).find((x) => x && x.id === profileId)
  const kind = removableKind(p, ex)
  const next = kind && withoutKind(p, kind)
  if (!p || !kind || !next) return false
  const before = { equipment: p.equipment, had: 'machines' in p, machines: p.machines }
  st.update((s) => {
    const q = (s.equipProfiles || []).find((x) => x && x.id === profileId)
    if (q) {
      q.equipment = next.equipment
      q.machines = next.machines
    }
  })
  const name = KIND_BY_ID[kind]?.label() ?? kind
  useUI.getState().toast(`${name}: not at ${p.name || 'My gym'}. Got it.`, {
    action: 'Undo',
    onAction: () =>
      useStore.getState().update((s) => {
        const q = (s.equipProfiles || []).find((x) => x && x.id === profileId)
        if (!q) return
        q.equipment = before.equipment
        if (before.had) q.machines = before.machines
        else delete q.machines
      }),
  })
  return true
}

/** The small "Not at my gym" button beside a machine exercise, when there is one to take out. */
export interface NotHereButtonProps {
  /** The gym the list is filtered for; nothing is shown without one. */
  profile: (MachineProfile & Pick<EquipProfile, 'id'>) | null | undefined
  ex: NotHereEx | null | undefined
  onDone?: () => void
}

export function NotHereButton({ profile, ex, onDone }: NotHereButtonProps) {
  const kind = removableKind(profile, ex)
  if (!kind || !profile || !ex) return null
  const label = `Not at my gym: ${KIND_BY_ID[kind]?.label() ?? kind}`
  // One per row of a list, so a screen reader hears the exercise first (P4).
  return (
    <button
      type="button"
      className="iconbtn mk-not"
      aria-label={nameIn(exerciseNameText(ex), label)}
      title={label}
      onClick={(ev) => {
        ev.stopPropagation()
        if (notAtMyGym(profile.id, ex)) onDone?.()
      }}
    >
      <Icon name="machineOff" />
    </button>
  )
}
