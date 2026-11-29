/** @jsxImportSource @solidjs/web */
// Structural balance, in Solid (migration-plan.md, C5; was StructuralBalance.tsx): your lifts against
// a published ratio table (lib/structuralBalance.ts does the sums), one row per role.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { countedS } from '../lib/counted-log.ts'
import { nav } from '../lib/nav.ts'
import { computeBalance, overrideKey, withOverride } from '../lib/structuralBalance.ts'
import { TEMPLATES, TEMPLATE_LIST, DEFAULT_TEMPLATE_ID } from '../lib/structuralBalanceTemplates.ts'
import type { BalanceRole, BalanceTemplate } from '../lib/structuralBalance.ts'
import type { Exercise } from '../lib/domain-types.ts'
import Icon from '../components/Icon.solid.tsx'
import { Segmented } from '../components/ui.solid.ts'
import { exercisePicker } from '../components/sheets/solid-sheets-lazy.ts'
import BalanceRow from './structural-balance/BalanceRow.solid.tsx'

// The ratio tables by id, for a lookup by a synced (so untrusted) string.
const TEMPLATE_BY_ID: Record<string, BalanceTemplate | undefined> = TEMPLATES
const TEMPLATE_OPTIONS = TEMPLATE_LIST.map((tpl) => ({ value: tpl.id, label: tpl.label }))

export default function StructuralBalance() {
  // Exercises kept out of progression are kept out of the statistics too (lib/counted-log.js).
  const S = useStore.select((s) => s.S)
  const counted = createMemo(() => countedS(S()))
  // Own keys only: a synced or imported id such as "constructor" would otherwise find an
  // Object.prototype member and take the screen down.
  const templateId = createMemo(() => {
    const id = S().balanceTemplate
    return id && Object.prototype.hasOwnProperty.call(TEMPLATES, id) ? id : DEFAULT_TEMPLATE_ID
  })
  const template = createMemo(() => TEMPLATE_BY_ID[templateId()] ?? TEMPLATES.poliquin)
  const results = createMemo(() => computeBalance(counted(), template()))
  const update = (mut: Parameters<ReturnType<typeof useStore.getState>['update']>[0]) => useStore.getState().update(mut)

  const setOverride = (role: BalanceRole, exId: string | null) => {
    const key = overrideKey(template(), role)
    update((s) => {
      s.balanceOverrides = withOverride(s.balanceOverrides, key, exId)
    })
  }
  // Headed by what a pick does here, like the routine editor's Replace (#110): the picker's own
  // heading is "Add exercise".
  const changeExercise = (role: BalanceRole) => {
    const picker = exercisePicker(
      (ex: Exercise) => {
        setOverride(role, ex.id)
        picker.close()
      },
      { title: 'Change exercise' },
    )
  }

  return (
    <>
      <div class="hdr">
        <button class="iconbtn" data-back="/stats" onClick={() => nav('/stats')} aria-label="Stats">
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, 'margin-inline-start': '12px' }}>
          <h1>Structural balance</h1>
          <div class="sub">Compare your lifts against a published ratio table to find the weak link.</div>
        </div>
      </div>

      <Segmented
        class="seg-range"
        value={templateId()}
        onChange={(id: string) =>
          update((s) => {
            s.balanceTemplate = id
          })
        }
        options={TEMPLATE_OPTIONS}
      />

      <div class="card">
        <For each={results()} keyed={(r) => r.roleId}>
          {(r) => (
            <Show when={template().roles.find((role) => role.id === r().roleId)}>
              {(role) => (
                <BalanceRow
                  result={r()}
                  role={role()}
                  onChange={() => changeExercise(role())}
                  onDefault={() => setOverride(role(), null)}
                />
              )}
            </Show>
          )}
        </For>
      </div>
    </>
  )
}
