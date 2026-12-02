/** @jsxImportSource @solidjs/web */
import { For, untrack } from 'solid-js'
import { iconChoice } from '../lib/streak-icons.ts'
import { StreakFlame, FreezeGlyph } from '../shell/react-parts.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import { useStore } from '../store/useStore.ts'
import { StreakIconPicker } from './StreakIconPicker.solid.tsx'
import { sameChoice, streakIconTitle, type StreakKind } from './streak-icon-picker.ts'
import { Row } from './ui.solid.ts'

/** The small preview of a choice, for the Settings row's value. */
function StreakIconValue(props: { kind: StreakKind }) {
  const kind = untrack(() => props.kind)
  const own = useStore.select(({ S }) => iconChoice(S, kind), sameChoice)
  const Glyph = kind === 'freeze' ? FreezeGlyph : StreakFlame
  return (
    <span class={'sip-val' + (own() ? ' is-own' : '')}>
      <ReactIsland component={Glyph} />
    </span>
  )
}

const KINDS = ['flame', 'freeze'] as const

/** The two rows under Icons. */
export function StreakIconRows() {
  return (
    <>
      <For each={KINDS}>
        {(kind) => (
          <Row
            icon={kind === 'freeze' ? 'snowflake' : 'flame'}
            iconTint={kind === 'freeze' ? 'var(--teal)' : 'var(--orange)'}
            title={streakIconTitle(kind)}
            value={<StreakIconValue kind={kind} />}
            accessory="chevron"
            onClick={() => openSolidSheet(() => <StreakIconPicker kind={kind} />)}
          />
        )}
      </For>
    </>
  )
}
