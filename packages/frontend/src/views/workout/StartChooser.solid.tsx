/** @jsxImportSource @solidjs/web */
/* ---------- start chooser (no active workout) ---------- */
// What it offers is start-choice.ts.
import { For, Show, createMemo } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { nav } from '../../lib/nav.ts'
import { todayISO, exCount, DAYN } from '../../lib/format.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { startFlow } from '../../components/start/start-flow.ts'
import { startOrPreview } from '../../components/start/start-sheets.ts'
import Icon from '../../components/Icon.solid.tsx'
import Button from '../../components/Button.solid.tsx'
import { startChoice } from './start-choice.ts'

export default function StartChooser() {
  const S = useStore.select((s) => s.S)
  const c = createMemo(() => startChoice(S(), todayISO()))
  return (
    <div class="narrow">
      <div class="hdr">
        <div>
          <h1>Start workout</h1>
          <div class="sub">
            {DAYN[new Date().getDay()]} ·{' '}
            {c().todayRoutines.length ? `today is ${c().todayName}` : 'rest day, but no one’s stopping you'}
          </div>
        </div>
      </div>
      <Show when={c().todayRoutines.length > 0}>
        <div class="card" style={{ 'border-color': 'var(--acc)' }}>
          <h2 class="accent">
            Today's plan
            {c().todayOvr ? ' · ' + 'rescheduled' : ''}
          </h2>
          <div class="row between" style={{ 'margin-bottom': '12px' }}>
            <div>
              <div class="big">{c().todayName}</div>
              <div class="muted small">{exCount(c().todayRoutines.reduce((n, r) => n + r.ex.length, 0))}</div>
            </div>
            <span
              class="lrow-i"
              style={{ width: '38px', height: '38px', 'border-radius': '9px', 'font-size': 'var(--fs-title2)' }}
            >
              <Icon name={glyphOf(c().todayRoutines[0]?.emoji)} />
            </span>
          </div>
          <Button variant="primary" icon="play" onClick={() => startOrPreview(c().todayIds)}>
            {`Start ${c().todayName}`}
          </Button>
        </div>
      </Show>
      <Show when={c().others.length > 0}>
        <h4 class="sec">Other routines</h4>
        <div class="list">
          <For each={c().others}>
            {(r) => (
              <div class="item" onClick={() => startOrPreview([r.id])}>
                <span class="lrow-i">
                  <Icon name={glyphOf(r.emoji)} />
                </span>
                <div class="grow">
                  <div class="tt">{r.name}</div>
                  <div class="ss">{exCount(r.ex.length)}</div>
                </div>
                <span class="tag acc">Start</span>
              </div>
            )}
          </For>
        </div>
      </Show>
      <div style={{ height: '14px' }} />
      <Button icon="shuffle" onClick={() => startFlow([])}>
        Freestyle workout (pick as you go)
      </Button>
      <Show when={!S().routines.length}>
        <div style={{ height: '10px' }} />
        <Button variant="primary" onClick={() => nav('/plan')}>
          Build a plan first
        </Button>
      </Show>
    </div>
  )
}
