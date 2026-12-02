/** @jsxImportSource @solidjs/web */
import { ruleLabel } from '../lib/streak-explain.ts'
import { currentRule, EXCUSE_CHOICES, excuseCapOf, setExcuseCap } from '../lib/streak-rule.ts'
import { useStore } from '../store/useStore.ts'
import { streakRuleSheet } from './sheets/solid-sheets-lazy.ts'
import { Row, Segmented } from './ui.solid.ts'

/**
 * Settings → Look & Home: how many missed weeks a year a sick, travel or injured day note keeps
 * the streak through (api/coach/core/streak.ts). Off leaves those weeks to the freezes.
 */
function StreakExcuseRow() {
  const cap = useStore.select((s) => excuseCapOf(s.S))
  const update = useStore.getState().update
  return (
    <Row
      icon="cloud"
      iconTint="var(--indigo)"
      title="Sick and travel weeks"
      subtitle="A day note saying sick, travelling or injured keeps the streak going, this many weeks a year."
    >
      <Segmented
        class="seg-inline"
        options={EXCUSE_CHOICES.map((n) => ({ value: String(n), label: n ? String(n) : 'Off' }))}
        value={String(cap())}
        onChange={(v) =>
          update((s) => {
            setExcuseCap(s, Number(v))
          })
        }
      />
    </Row>
  )
}

/** The Settings row. */
export function StreakRuleRows() {
  const rule = useStore.select((s) => currentRule(s.S))
  return (
    <>
      <Row
        icon="snowflake"
        iconTint="var(--teal)"
        title="Streak freezes"
        value={ruleLabel(rule())}
        accessory="chevron"
        onClick={streakRuleSheet}
      />
      <StreakExcuseRow />
    </>
  )
}
