/** @jsxImportSource @solidjs/web */
// The switchable categories as rows, for the intake's consent screen (migration-plan.md, C6; was
// OptionalRows in CoachSees.tsx). The writes are coach-sees-core.ts.
import { For } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { OPTIONAL_TEXT } from '../../lib/coach.ts'
import { OPTIONAL_CATEGORIES, shareOf } from '../../../../api/coach/core/categories.ts'
import { sx } from '../../solid/sx.ts'
import { ob } from '../../coach.styles.ts'
import { Switch } from '../ui.solid.ts'
import { sameShare, setShare } from '../coach-sees-core.ts'

export default function OptionalRows() {
  const share = useStore.select((s) => shareOf(s.S), sameShare)
  return (
    <For each={OPTIONAL_CATEGORIES}>
      {(c) => {
        const text = () => OPTIONAL_TEXT[c.id]?.() || [c.id, '']
        return (
          <div {...sx(null, ob.consentRow)}>
            <Switch checked={share()[c.id]} onChange={(v) => setShare(c.id, v)} aria-label={text()[0]} />
            <div {...sx(null, ob.consentBody)}>
              <b {...sx(null, ob.consentTitle)}>{text()[0]}</b>
              <span {...sx(null, ob.consentText)}>{text()[1]}</span>
            </div>
          </div>
        )
      }}
    </For>
  )
}
