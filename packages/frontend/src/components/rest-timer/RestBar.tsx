// The rest between sets, as one row: the clock (tap to set it), then −15 s, +15 s, pause and Skip.
// −15 and +15 sit together in number-line order; Skip is pushed to the far edge, away from the
// button you tap to buy more time. Pause sits between them as an icon (#193): it holds the time,
// it neither adds nor ends it. A rest that is over has nothing left to hold, so Ready offers no
// pause, but its slot stays (an invisible stand-in) and Skip is as wide as Dismiss (both labels
// share one cell, one of them hidden), and the clock keeps room for the other of its two faces
// (data-alt, a hidden line in index.css): the row never reflows when the rest turns Ready, so a
// thumb on +15 never lands on −15.
import { createMemo, createSignal, onSettled, Show } from 'solid-js'
import { useUI, type RestTimer } from '../../store/useUI.ts'
import { REST_MAX } from '../../lib/duration.ts'
import Button from '../Button.tsx'
import Icon from '../Icon.tsx'
import { adjustRestSheet, clock, fillOf, skipFitsIn } from './rest-left.ts'

export default function RestBar(props: { t: RestTimer }) {
  let acts: HTMLDivElement | undefined
  const [skipFits, setSkipFits] = createSignal(true)
  onSettled(() => {
    const el = acts
    if (!el) return
    const measure = () => {
      const fits = skipFitsIn(el)
      if (fits !== null) setSkipFits(fits)
    }
    // The observer delivers an initial size after layout, before paint. An immediate read here
    // forces layout of the workout while the set and timer are still being updated.
    if (typeof ResizeObserver === 'undefined') {
      measure()
      return
    }
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  })
  // Restarting a rest replaces its state even when the clock, fill and controls still
  // display the same values. Compare those values before writing to the dock's DOM.
  const ready = createMemo(() => !!props.t.ready)
  const paused = createMemo(() => !!props.t.paused)
  const switching = createMemo(() => props.t.kind === 'switch')
  const label = () => (switching() ? 'Switch sides' : paused() ? 'Paused' : 'Rest')
  const face = createMemo(() => (ready() ? 'Ready' : clock(props.t.left)))
  // A rest before a hold that starts by itself says which one, and offers Stop auto under the
  // rest's own buttons (which keep their places: Pause, +15 s and Skip are the chain's for a rest).
  const autoNext = createMemo(() => (!ready() && props.t.autoNext) || '')
  const fill = createMemo(() => fillOf(props.t))
  const maxed = createMemo(() => !ready() && props.t.left >= REST_MAX)
  return (
    <div
      id="timer"
      data-tour="rest"
      class={
        'rest' +
        (paused() ? ' paused' : '') +
        (switching() ? ' switch' : '') +
        (ready() ? ' ready' : '') +
        (autoNext() ? ' auto' : '')
      }
    >
      <div class="bar" aria-hidden="true">
        <i style={{ transform: `scaleX(${fill()})` }} />
      </div>
      <button type="button" class="tclock" onClick={adjustRestSheet} aria-label={face() + '. Change the time left'}>
        <span class="t" role={ready() ? 'status' : undefined} data-alt={ready() ? '0:00' : 'Ready'}>
          {face()}
        </span>
        <span class="lbl">
          {label()}
          <Icon name="chevronDown" />
        </span>
      </button>
      <div class="acts" ref={(el) => (acts = el)}>
        <Button
          size="sm"
          class="adj"
          icon="minus"
          aria-label={'Less time' + ', ' + `${15} seconds`}
          onClick={() => useUI.getState().addRest(-15)}
        >
          15s
        </Button>
        <Button
          size="sm"
          class="adj"
          icon="plus"
          aria-label={'More time' + ', ' + `${15} seconds`}
          disabled={maxed()}
          onClick={() => useUI.getState().addRest(15)}
        >
          15s
        </Button>
        <Show
          when={!ready()}
          fallback={<Button size="sm" class="pause-slot" icon="pause" disabled tabindex={-1} aria-hidden="true" />}
        >
          <Button
            size="sm"
            class="pause"
            icon={paused() ? 'play' : 'pause'}
            aria-label={paused() ? 'Resume' : 'Pause'}
            aria-pressed={paused() ? 'true' : 'false'}
            onClick={() => (props.t.paused ? useUI.getState().resumeRest() : useUI.getState().pauseRest())}
          />
        </Show>
        <button
          type="button"
          class={'btn primary sm skip' + (skipFits() ? '' : ' icon-only')}
          onClick={() => useUI.getState().skipRest()}
          aria-label={skipFits() ? undefined : ready() ? 'Dismiss' : 'Skip'}
        >
          <Show when={skipFits()} fallback={<Icon name={ready() ? 'xmark' : 'skipForward'} />}>
            <span>
              <span class="on">{ready() ? 'Dismiss' : 'Skip'}</span>
              <span class="off" aria-hidden="true">
                {ready() ? 'Skip' : 'Dismiss'}
              </span>
            </span>
          </Show>
          <span class="skip-probe" aria-hidden="true">
            <span>Skip</span>
            <span>Dismiss</span>
          </span>
        </button>
      </div>
      <Show when={autoNext()}>
        <div class="autorow next">
          <span class="up">{`Up next: ${autoNext()}, starts by itself`}</span>
          <Button size="sm" icon="xmark" onClick={() => useUI.getState().stopAuto()}>
            Stop auto
          </Button>
        </div>
      </Show>
    </div>
  )
}
