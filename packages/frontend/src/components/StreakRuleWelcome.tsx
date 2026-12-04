/** @jsxImportSource @solidjs/web */
import { createSignal } from 'solid-js'
import type { StreakRuleId } from '../lib/domain-types.ts'
import { NEW_PROFILE_RULE, setStreakRule } from '../lib/streak-rule.ts'
import { sx } from '../solid/sx.ts'
import { useStore } from '../store/useStore.ts'
import { styles } from './StreakRule.styles.ts'
import { RuleOptions } from './StreakRuleOptions.solid.tsx'
import { Button } from './ui.solid.ts'

/**
 * A new profile's first pick (S.streakRuleAsk, set by freshState): on Home until answered, Gentle
 * ready to go. A first pick judges every week, so sessions imported later count by it too.
 */
export function StreakRuleWelcome() {
  const update = useStore.getState().update
  const [pick, setPick] = createSignal<StreakRuleId>(NEW_PROFILE_RULE)
  const save = () =>
    update((s) => {
      setStreakRule(s, pick(), undefined, { always: true })
      delete s.streakRuleAsk
    })
  return (
    <div class="card rule-welcome" data-rule-welcome>
      <div {...sx('rule-welcome-t', styles.ruleWelcomeT)}>How strict should your streak be?</div>
      <div class="muted small" style={{ margin: '2px 0 12px' }}>
        Your streak counts weeks with at least one workout. Freezes can cover the odd missed week.
      </div>
      <RuleOptions value={pick()} onChange={setPick} name="streak-rule-welcome" />
      <div class="muted small" style={{ margin: '10px 2px 12px' }}>
        You can change it later in Settings. A change counts from then on.
      </div>
      <Button variant="tinted" onClick={save}>
        Save
      </Button>
    </div>
  )
}
