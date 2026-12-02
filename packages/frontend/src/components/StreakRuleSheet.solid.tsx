/** @jsxImportSource @solidjs/web */
import { createSignal, Show, untrack } from 'solid-js'
import { fmtDate } from '../lib/format.ts'
import { fromNowOn, ruleLabel } from '../lib/streak-explain.ts'
import { currentRule, setStreakRule, streakRuleOf } from '../lib/streak-rule.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import Icon from './Icon.solid.tsx'
import { RuleOptions } from './StreakRuleOptions.solid.tsx'
import { Button } from './ui.solid.ts'

/** Settings: the rule picker with Save, and what saving it means, said before it is saved. */
export function StreakRuleSheet(props: { close: () => void }) {
  const update = useStore.getState().update
  const now = useStore.select(({ S }) => currentRule(S))
  const since = useStore.select(({ S }) => streakRuleOf(S)?.since)
  const [pick, setPick] = createSignal(untrack(now))
  const changed = () => pick() !== now()
  const save = () => {
    update((s) => {
      setStreakRule(s, pick())
    })
    useUI.getState().toast(`From now on: ${ruleLabel(pick())}.`)
    props.close()
  }
  return (
    <div class="rule-sheet">
      <h3>Streak freezes</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        How forgiving should your week streak be?
      </div>
      <RuleOptions value={pick()} onChange={setPick} />
      <div class="rule-note small" data-rule-note aria-live="polite">
        <Show
          when={changed()}
          fallback={
            <>
              <Icon name="check" />
              <span>
                {since()
                  ? `${ruleLabel(now())} since the week of ${fmtDate(since())}.`
                  : `Your rule right now: ${ruleLabel(now())}.`}
              </span>
            </>
          }
        >
          <Icon name="info" />
          <span>{fromNowOn(pick())}</span>
        </Show>
      </div>
      <div style={{ height: '14px' }} />
      <Button variant="primary" disabled={!changed()} onClick={save}>
        Save
      </Button>
    </div>
  )
}
export const openStreakRuleSheet = () => openSolidSheet((close) => <StreakRuleSheet close={close} />)
