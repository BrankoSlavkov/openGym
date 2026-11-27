/** @jsxImportSource @solidjs/web */
// A run of the tour or a tutorial on the real screens (migration-plan.md, A6; was Run in Tour.tsx).
// A spotlight is cut out over one element (data-tour="..."), the rest of the screen is dimmed and
// takes no taps or scrolling, and a small card says what it is. While the element is off screen
// the card speaks from the middle instead of pointing at nothing. The run itself (stops, moves,
// following) is create-tour-run.solid.ts.
import { createMemo, For, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import {
  markTourDone,
  openTour,
  placeCard,
  TUTORIALS,
  TUTORIAL_COPY,
  type Flow,
  type Tutorial,
} from '../../lib/tour.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Tour.styles.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { copyOf } from './tour-copy.ts'
import { holeOf, nameOf, viewBand } from './tour-frame.ts'
import { leaveSandbox } from './tour-sandbox.ts'
import { createTourRun } from './create-tour-run.solid.ts'
import TourBar from './TourBar.solid.tsx'

// A tutorial from the closing card: the tour counts as seen, the tutorial runs from its start.
const runTutorial = (flow: Tutorial) => {
  markTourDone()
  leaveSandbox()
  openTour({ kind: 'run', at: null, flow })
}
const px = (v: number) => v + 'px'

export default function TourRun(props: { at: string | null; flow: Flow }) {
  // A run starts once, at its stop; a new run (another flow) is a new component (Tour.solid.tsx).
  const run = createTourRun(
    untrack(() => props.at),
    untrack(() => props.flow),
  )
  const step = run.step
  const S = useStore.select((s) => s.S)
  const copy = createMemo(() => copyOf(step().id))
  const view = () => run.band() || viewBand(run.insets)
  const hole = createMemo(() => holeOf(run.rect(), view()))
  const pos = createMemo(() => {
    const v = view()
    return placeCard(hole(), run.card(), { vw: v.vw, vh: v.vh, top: v.top, bottom: v.bottom })
  })
  const motion = () => (run.reduced ? 'none' : undefined)
  const open = () => !!(step().tap || step().open || step().go || step().intercept)
  const last = () => run.i() === run.steps.length - 1
  const what = createMemo(() => nameOf(run.anchorEl()))
  // Between stops, and for a moment while the element scrolls into view, the card waits unseen
  // rather than flashing up in the middle.
  const settling = () => {
    run.tick()
    return !run.ready() || (!!step().anchor && !run.rect() && Date.now() - run.shownAt() < 700)
  }
  const routine = createMemo(() => (step().commit ? S().routines.find((r) => r.id === run.made()) : null))
  const counter = () => <span {...sx(null, x.count)}>{`Step ${run.i() + 1} of ${run.steps.length}`}</span>
  const skip = () => (
    <Show when={!last()}>
      <button type="button" {...sx('tour-skip', x.skip)} onClick={() => run.finish(false)}>
        {run.tutorial ? 'Skip' : 'Skip tour'}
      </button>
    </Show>
  )
  const block = sx('tour-block', x.block)

  return (
    <Show
      when={!step().free}
      fallback={<TourBar run={run} title={copy()[0]} body={copy()[1]} counter={counter()} skip={skip()} />}
    >
      <div {...sx('tour', x.root)} data-step={step().id} data-flow={run.flow}>
        <Show when={hole()} fallback={<div {...sx('tour-block', x.block, x.dim)} />}>
          {(h) => (
            <>
              <div
                {...sx('tour-hole', x.hole)}
                data-testid="tour-hole"
                style={{
                  top: px(h().top),
                  left: px(h().left),
                  width: px(h().width),
                  height: px(h().height),
                  transition: motion(),
                }}
              />
              {/* Four panes around the hole take the taps the dimmed screen should not get. */}
              <div {...block} style={{ top: '0px', left: '0px', right: '0px', height: px(Math.max(0, h().top)) }} />
              <div {...block} style={{ top: px(h().top + h().height), left: '0px', right: '0px', bottom: '0px' }} />
              <div
                {...block}
                style={{ top: px(h().top), left: '0px', width: px(Math.max(0, h().left)), height: px(h().height) }}
              />
              <div
                {...block}
                style={{ top: px(h().top), left: px(h().left + h().width), right: '0px', height: px(h().height) }}
              />
              <Show when={!open()}>
                <div
                  {...block}
                  style={{ top: px(h().top), left: px(h().left), width: px(h().width), height: px(h().height) }}
                />
              </Show>
            </>
          )}
        </Show>
        <div
          {...sx(
            ['tour-card', !hole() && 'tour-center'],
            x.card,
            !hole() && x.center,
            !!hole() && pos().arrow != null && x.cardWithArrow,
          )}
          ref={run.setCardEl}
          tabindex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-t"
          aria-describedby="tour-b"
          data-side={hole() ? pos().side : 'center'}
          style={{
            ...(hole() ? { top: px(pos().top), left: px(pos().left), transition: motion() } : null),
            visibility: settling() ? 'hidden' : undefined,
          }}
        >
          <Show when={hole() && pos().arrow != null}>
            <span
              {...sx(null, x.arrow, pos().side === 'below' && x.below, pos().side === 'above' && x.above)}
              aria-hidden="true"
              style={{ left: px(pos().arrow ?? 0) }}
            />
          </Show>
          <div {...sx(null, x.top)}>
            {counter()}
            {skip()}
          </div>
          <h2 id="tour-t" {...sx(null, x.h2)}>
            {copy()[0]}
          </h2>
          <p id="tour-b" {...sx(null, x.p)}>
            {copy()[1]}
            {step().commit && !routine()?.ex.length ? ' ' + 'Add an exercise first, then it’s worth saving.' : ''}
            <Show when={what()}>
              <span {...sx('tour-sr', x.sr)}> {`Pointing at: ${what()}`}</span>
            </Show>
          </p>
          <Show when={step().id === 'done'}>
            <div {...sx(null, x.list)} role="group" aria-label="Tutorials">
              <For each={TUTORIALS}>
                {(f) => (
                  <button type="button" {...sx('tour-tut', x.tut)} onClick={() => runTutorial(f)}>
                    <span {...sx(null, x.tutText)}>
                      <span {...sx('tour-tut-t', x.tutTitle)}>{TUTORIAL_COPY[f]()[0]}</span>
                      <span {...sx(null, x.tutSub)}>{TUTORIAL_COPY[f]()[1]}</span>
                    </span>
                    <Icon name="chevronRight" {...sx(null, x.tutIcon)} />
                  </button>
                )}
              </For>
            </div>
          </Show>
          <div {...sx(null, x.acts)}>
            <Show when={run.i() > 0}>
              <Button {...sx(null, x.act)} onClick={() => run.go(-1)}>
                Back
              </Button>
            </Show>
            <Show
              when={step().commit}
              fallback={
                <Show
                  when={step().go || step().intercept}
                  fallback={
                    <Button {...sx(null, x.act)} variant="primary" onClick={() => run.go(1)}>
                      {last() ? (run.tutorial ? 'Done' : 'Let’s go') : 'Next'}
                    </Button>
                  }
                >
                  <Button {...sx(null, x.act)} variant="primary" onClick={run.showMe}>
                    Show me
                  </Button>
                </Show>
              }
            >
              <Button {...sx(null, x.act)} variant="primary" disabled={!routine()?.ex.length} onClick={run.save}>
                Save plan
              </Button>
            </Show>
          </div>
        </div>
      </div>
    </Show>
  )
}
