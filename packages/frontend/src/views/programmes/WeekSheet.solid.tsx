/** @jsxImportSource @solidjs/web */
// One week of a programme (migration-plan.md, C7b; was in Programmes.tsx): a deload, the effort for
// the week, and a %1RM per lift. Every change is saved at once through lib/programmes.ts.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { exerciseNameText, fmtNum } from '../../lib/format.ts'
import { exOr } from '../../lib/exercises.ts'
import { weightIncrement } from '../../lib/progression.ts'
import { exView, viewTarget, exUnitOf } from '../../lib/ex-unit.ts'
import { programmeById, saveProgramme, stepWeek, cleanWeek, pctWeight, cleanPct } from '../../lib/programmes.ts'
import type { ProgrammeWeek, RoutineSlot } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { Button, Row, Switch } from '../../components/ui.solid.ts'
import PctField from './PctField.solid.tsx'
import { RPES, cloneWeek, liftsOf, rpeText } from './programme-text.ts'

function WeekSheet(props: { id: string; index: number; close: () => void }) {
  const S = useStore.select((s) => s.S)
  const p = createMemo(() => programmeById(S(), props.id))
  const w = createMemo(() => p()?.weeks[props.index])
  // `fn` may hand back loose values (an rpe of null to clear it): cleanWeek tidies them.
  const setWeek = (fn: (week: ProgrammeWeek) => unknown) =>
    useStore.getState().update((s) => {
      const cur = programmeById(s, props.id)
      if (!cur) return
      const weeks = cur.weeks.slice()
      weeks[props.index] = cleanWeek(fn(cloneWeek(weeks[props.index] || {})))
      saveProgramme(s, { ...cur, weeks })
    })
  const setPct = (exId: string, v: number | null) =>
    setWeek((x) => {
      const tgt = { ...(x.t || {}) }
      const pct = cleanPct(v)
      if (pct == null) {
        const { pct: _, ...rest } = tgt[exId] || {}
        tgt[exId] = rest
      } else tgt[exId] = { ...(tgt[exId] || {}), pct }
      return { ...x, t: tgt }
    })
  const lifts = createMemo(() => {
    const prog = p()
    return prog ? liftsOf(S(), prog) : []
  })
  const Lift = (lp: { cfg: RoutineSlot }) => {
    const pct = () => w()?.t?.[lp.cfg.id]?.pct ?? null
    // Worked out and rounded in the lift's own weight unit (#657): 5 lb steps on a lb-pinned bar.
    const unit = () => exUnitOf(S(), lp.cfg.id)
    const est = () => {
      const v = pct()
      const st = S()
      return v != null
        ? pctWeight(exView(st, lp.cfg.id), lp.cfg.id, v, {
            step: weightIncrement(viewTarget(st, lp.cfg.id, lp.cfg), unit()),
          })
        : null
    }
    const name = () => exerciseNameText(exOr(lp.cfg.id))
    return (
      <div class="lrow prog-lift">
        <span class="lrow-m">
          <span class="lrow-t">{name()}</span>
          <Show when={pct() != null}>
            <span class="lrow-s">
              {est() != null ? `about ${fmtNum(est() as number) + ' ' + unit()}` : 'Log a set first to work this out'}
            </span>
          </Show>
        </span>
        <PctField pct={pct()} onChange={(v) => setPct(lp.cfg.id, v)} label={`%1RM for ${name()}`} />
      </div>
    )
  }
  return (
    <Show when={p() && w() ? p() : undefined}>
      {(prog) => (
        <>
          <h3>{`Week ${props.index + 1} of ${prog().weeks.length}`}</h3>
          <div class="sect-b" style={{ 'margin-bottom': '14px' }}>
            <Row
              icon="chartLineSlash"
              iconTint="var(--orange)"
              title="Deload week"
              subtitle="Lighter weights, and its sessions do not count toward progression."
            >
              <Switch checked={w()?.deload === true} onChange={(v) => setWeek((x) => ({ ...x, deload: v }))} />
            </Row>
          </div>
          <div class="small muted" style={{ margin: '0 2px 6px' }}>
            Effort for the week
          </div>
          <div class="chips" style={{ 'margin-bottom': '14px' }}>
            <button class={{ chip: true, on: w()?.rpe == null }} onClick={() => setWeek((x) => ({ ...x, rpe: null }))}>
              None
            </button>
            <For each={RPES} keyed={false}>
              {(v) => (
                <button
                  class={{ chip: true, on: w()?.rpe === v() }}
                  onClick={() => setWeek((x) => ({ ...x, rpe: v() }))}
                >
                  {rpeText(v(), S())}
                </button>
              )}
            </For>
          </div>
          <div class="small muted" style={{ margin: '0 2px 6px' }}>
            %1RM per lift
          </div>
          <div class="sect-b prog-lifts" style={{ 'margin-bottom': '6px' }}>
            <For each={lifts()} keyed={(cfg) => cfg.id}>
              {(cfg) => <Lift cfg={cfg()} />}
            </For>
          </div>
          <div class="small dim" style={{ margin: '0 2px 14px' }}>
            Empty leaves the weight to your progression. A %1RM is worked out from your best estimated 1RM.
          </div>
          <Show when={props.index > 0}>
            <Button variant="tinted" icon="copy" onClick={() => setWeek(() => stepWeek(prog().weeks[props.index - 1]))}>
              Same as last week, a bit heavier
            </Button>
          </Show>
          <Button variant="primary" onClick={() => props.close()} style={{ 'margin-top': '8px' }}>
            Done
          </Button>
        </>
      )}
    </Show>
  )
}

export const weekSheet = (id: string, index: number) =>
  openSolidSheet((close) => <WeekSheet id={id} index={index} close={close} />)
