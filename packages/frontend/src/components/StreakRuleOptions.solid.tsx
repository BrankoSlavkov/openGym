/** @jsxImportSource @solidjs/web */
import { For, Show } from 'solid-js'
import type { StreakRuleId } from '../lib/domain-types.ts'
import { ruleDesc, ruleLabel } from '../lib/streak-explain.ts'
import { RULE_IDS } from '../lib/streak-rule.ts'
import { sx } from '../solid/sx.ts'
import Icon from './Icon.solid.tsx'
import { styles } from './StreakRule.styles.ts'

/** The three rules as a radio list, each with what it does. */
interface RuleOptionsProps {
  value: StreakRuleId
  onChange: (rule: StreakRuleId) => void
  name?: string
}

export function RuleOptions(props: RuleOptionsProps) {
  return (
    <div {...sx('rule-opts', styles.ruleOpts)} role="radiogroup" aria-label="Streak freezes">
      <For each={RULE_IDS}>
        {(r) => (
          <button
            type="button"
            role="radio"
            aria-checked={props.value === r ? 'true' : 'false'}
            data-rule={r}
            class={'rule-opt' + (props.value === r ? ' on' : '')}
            onClick={() => props.onChange(r)}
            name={props.name ?? 'streak-rule'}
          >
            <span class="rule-dot" aria-hidden="true">
              <Show when={props.value === r}>
                <Icon name="check" />
              </Show>
            </span>
            <span {...sx('rule-txt', styles.ruleTxt)}>
              <span {...sx('rule-t', styles.ruleT)}>{ruleLabel(r)}</span>
              <span {...sx('rule-d', styles.ruleD)}>{ruleDesc(r)}</span>
            </span>
          </button>
        )}
      </For>
    </div>
  )
}
