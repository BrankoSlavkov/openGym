/** @jsxImportSource @solidjs/web */
// Plan → Programmes (#159), in Solid (migration-plan.md, C7b; was Programmes.tsx): the list, the
// running one's controls and the starter programmes. A programme's own screen is
// ProgrammeEdit.solid.tsx. The model is lib/programmes.ts; this screen only ever writes through it.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { nav } from '../lib/nav.ts'
import { starterProgrammeOptions, buildStarterProgramme } from '../lib/starter.ts'
import { programmesOf, programmeStatus, newProgramme, saveProgramme } from '../lib/programmes.ts'
import Icon from '../components/Icon.solid.tsx'
import EmptyState from '../components/EmptyState.solid.tsx'
import { Button, Row, Section } from '../components/ui.solid.ts'
import type { ScreenProps } from '../shell/solid-views.ts'
import RunningCard from './programmes/RunningCard.solid.tsx'
import { STARTER_COPY } from './programmes/programme-text.ts'

export default function Programmes(_props: Partial<ScreenProps>) {
  const S = useStore.select((s) => s.S)
  const list = createMemo(() => programmesOf(S()))
  const runningId = createMemo(() => programmeStatus(S())?.programme.id)

  const create = () => {
    const p = newProgramme(useStore.getState().S, 'My programme', 4)
    if (!p) return
    useStore.getState().update((s) => {
      saveProgramme(s, p)
    })
    nav('/plan/prog/' + p.id)
  }
  const addStarter = (id: string) => {
    const built = buildStarterProgramme(id, STARTER_COPY[id]?.().name ?? '')
    if (!built) return
    useStore.getState().update((s) => {
      s.routines = [...(s.routines || []), ...built.routines]
      saveProgramme(s, built.programme)
    })
    useUI
      .getState()
      .toast(
        built.routines.length === 1
          ? `Added with ${built.routines.length} new routine.`
          : `Added with ${built.routines.length} new routines.`,
      )
    nav('/plan/prog/' + built.programme.id)
  }
  const starters = starterProgrammeOptions().flatMap((o) => {
    const c = STARTER_COPY[o.id]?.()
    return c ? [{ ...o, ...c }] : []
  })

  return (
    <div class="narrow">
      <div class="hdr">
        <button class="iconbtn" data-back="/plan" onClick={() => nav('/plan')} aria-label="Plan">
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: '1', margin: '0 12px', 'min-width': '0' }}>
          <h1>Programmes</h1>
          <div class="sub">Your routines as a block of weeks, each week with its own %1RM or RPE.</div>
        </div>
      </div>
      <RunningCard />
      <Section title="Your programmes">
        <Show
          when={list().length}
          fallback={
            <EmptyState inSection text="No programmes yet. Make one from your plan, or grab a starter below.">
              <Button variant="tinted" icon="plus" onClick={create}>
                New programme
              </Button>
            </EmptyState>
          }
        >
          <For each={list()} keyed={(p) => p.id}>
            {(p) => (
              <Row
                icon="calendar"
                title={p().name || 'Programme'}
                accessory="chevron"
                subtitle={
                  (p().weeks.length === 1 ? `${p().weeks.length} week` : `${p().weeks.length} weeks`) +
                  (p().id === runningId() ? ' · ' + 'running' : '')
                }
                onClick={() => nav('/plan/prog/' + p().id)}
              />
            )}
          </For>
        </Show>
      </Section>
      <Show when={list().length > 0}>
        <Button variant="tinted" icon="plus" onClick={create}>
          New programme
        </Button>
      </Show>
      <Section
        title="Starter programmes"
        footer="Each adds its own routines, so your plan stays as it is until you start it."
      >
        <For each={starters}>
          {(o) => (
            <Row
              icon="clipboard"
              title={o.name}
              accessory="chevron"
              subtitle={o.about + ' ' + (o.days === 1 ? `${o.days} day a week` : `${o.days} days a week`)}
              onClick={() => addStarter(o.id)}
            />
          )}
        </For>
      </Section>
    </div>
  )
}
