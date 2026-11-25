import { useMemo } from 'react'
import { useNavigate } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { countedS } from '../lib/counted-log.ts'
import { exOr } from '../lib/exercises.ts'
import { exerciseNameFor, exerciseNameClass } from '../lib/exercise-name.ts'
import { nameIn } from '../lib/a11y-name.ts'
import Icon from '../components/Icon.tsx'
import { Button, Segmented } from '../components/ui.tsx'
import { exercisePicker, bwSheet } from '../sheets.tsx'
import { computeBalance, overrideKey, withOverride } from '../lib/structuralBalance.ts'
import { balanceStatusView } from '../lib/structuralBalance-view.ts'
import { TEMPLATES, TEMPLATE_LIST, DEFAULT_TEMPLATE_ID, EVALUATION_MODES } from '../lib/structuralBalanceTemplates.ts'
import type { BalanceRole, BalanceStatus, BalanceTemplate } from '../lib/structuralBalance.ts'
import type { Exercise } from '../lib/domain-types.ts'

// The ratio tables by id, for a lookup by a synced (so untrusted) string.
const TEMPLATE_BY_ID: Record<string, BalanceTemplate | undefined> = TEMPLATES

const STATUS_COLOR: Record<BalanceStatus, string> = {
  // Words, so the ink shades: the fills were 2:1 and less on the light theme's white card.
  balanced: 'var(--green-ink)',
  borderline: 'var(--gold-ink)',
  weak: 'var(--red-ink)',
  'no-data': 'var(--label-2)',
}

// A role pointed at a custom exercise since deleted (on this device or another) still names
// something rather than showing a blank line.
const exerciseName = (id: string | null) => (id ? exerciseNameFor(exOr(id)) : null)

export default function StructuralBalance() {
  const nav = useNavigate()
  // Exercises kept out of progression are kept out of the statistics too (lib/counted-log.js).
  const S = countedS(useStore((s) => s.S))
  const update = useStore((s) => s.update)
  // Own keys only: a synced or imported id such as "constructor" would otherwise find an
  // Object.prototype member and take the screen down.
  const templateId =
    S.balanceTemplate && Object.prototype.hasOwnProperty.call(TEMPLATES, S.balanceTemplate)
      ? S.balanceTemplate
      : DEFAULT_TEMPLATE_ID
  const template = TEMPLATE_BY_ID[templateId] ?? TEMPLATES.poliquin
  const results = useMemo(() => computeBalance(S, template), [S, template])

  const setOverride = (role: BalanceRole, exId: string | null) =>
    update((s) => {
      s.balanceOverrides = withOverride(s.balanceOverrides, overrideKey(template, role), exId)
    })
  const clearOverride = (role: BalanceRole) => setOverride(role, null)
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
      <div className="hdr">
        <button className="iconbtn" data-back="/stats" onClick={() => nav('/stats')} aria-label="Stats">
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, marginInlineStart: 12 }}>
          <h1>Structural balance</h1>
          <div className="sub">Compare your lifts against a published ratio table to find the weak link.</div>
        </div>
      </div>

      <Segmented
        className="seg-range"
        value={templateId}
        onChange={(id: string) =>
          update((s) => {
            s.balanceTemplate = id
          })
        }
        options={TEMPLATE_LIST.map((tpl) => ({ value: tpl.id, label: tpl.label }))}
      />

      <div className="card">
        {results.map((r) => {
          const role = template.roles.find((role) => role.id === r.roleId)
          if (!role) return null
          const view = balanceStatusView(r.status, r.needsAnchor)
          // The exercise the number came from when there is one, otherwise the one this role is
          // set to — a role you just pointed at an exercise should name it, logged or not.
          const exId = r.mappedExerciseId || r.configuredExerciseId
          const name = exerciseName(exId)
          const reps = role.evaluationMode === EVALUATION_MODES.REP_COUNT
          const actual = r.status === 'no-data' ? '–' : reps ? r.current?.r : `${Math.round(r.actualPct ?? 0)}%`
          const valueText = `${actual} / ${r.targetPct}${reps ? '' : '%'}`
          return (
            <div
              key={r.roleId}
              className="mrow"
              data-role-id={r.roleId}
              data-status={r.status}
              style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6, paddingBlock: 10 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                {/* `.mrow .nm` keeps to one line, and its ellipsis never reaches these block lines:
                  a label is cut off mid-word instead, and what goes is its reps and "each hand" —
                  what the standard asks for. So here the name wraps. */}
                <span className="nm" style={{ minWidth: 0, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                  <span style={{ display: 'block' }}>{role.label}</span>
                  <span className="small dim" style={{ display: 'block' }}>
                    <span className={exId ? exerciseNameClass(exOr(exId)) : ''} data-exercise-name>
                      {name}
                    </span>
                    {r.isOverridden ? ` · ${'Custom'}` : ''}
                  </span>
                  {r.needsBodyweight && (
                    <span className="small" data-needs-bodyweight style={{ display: 'block', color: 'var(--label-2)' }}>
                      Log your body weight to score this lift.
                    </span>
                  )}
                  {r.needsAnchor && (
                    <span className="small" data-needs-anchor style={{ display: 'block', color: 'var(--label-2)' }}>
                      Log the anchor lift to score this one.
                    </span>
                  )}
                </span>
                <span className="v" style={{ textAlign: 'end', flexShrink: 0 }}>
                  <span style={{ color: STATUS_COLOR[r.status] }}>{view.label}</span>
                  <span className="dim small" style={{ display: 'block' }}>
                    {valueText}
                  </span>
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {/* One set of these per lift, so each says which lift it is for (P4). */}
                {r.needsBodyweight && (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="plus"
                    aria-label={nameIn(role.label, 'Log body weight')}
                    onClick={() => bwSheet()}
                  >
                    Log body weight
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  icon="pencil"
                  aria-label={nameIn(role.label, 'Change exercise')}
                  onClick={() => changeExercise(role)}
                >
                  Change exercise
                </Button>
                {r.isOverridden && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={nameIn(role.label, 'Use default exercise')}
                    onClick={() => clearOverride(role)}
                  >
                    Use default exercise
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
