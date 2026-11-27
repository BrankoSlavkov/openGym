/** @jsxImportSource @solidjs/web */
// A stop where the screen is the user's (migration-plan.md, A6; was part of Run in Tour.tsx): a bar
// out of the way of the open sheet, and a ring, not a dimmer.
import { Show, type Element as SolidElement } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Tour.styles.ts'
import Button from '../Button.solid.tsx'
import { viewBand } from './tour-frame.ts'
import type { TourRun } from './create-tour-run.solid.ts'

export default function TourBar(props: {
  run: TourRun
  title: string
  body: string
  counter: SolidElement
  skip: SolidElement
}) {
  const run = props.run
  const view = () => run.band() || viewBand(run.insets)
  const atBottom = () => {
    const top = run.sheetTop()
    return top != null && top < view().top + 140
  }
  return (
    <div {...sx('tour tour-free', x.root)} data-step={run.step().id} data-flow={run.flow}>
      <Show when={run.sheetTop() == null && run.rect()}>
        {(rect) => (
          <div
            {...sx(null, x.ring)}
            style={{
              top: rect().top - 4 + 'px',
              left: rect().left - 4 + 'px',
              width: rect().width + 8 + 'px',
              height: rect().height + 8 + 'px',
              transition: run.reduced ? 'none' : undefined,
            }}
          />
        )}
      </Show>
      <div
        {...sx('tour-card tour-bar', x.card, x.bar, atBottom() && x.atBottom)}
        ref={run.setCardEl}
        tabindex={-1}
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-t"
        aria-describedby="tour-b"
        style={{ visibility: run.ready() ? undefined : 'hidden' }}
      >
        <div {...sx(null, x.top)}>
          {props.counter}
          {props.skip}
        </div>
        <h2 id="tour-t" {...sx(null, x.h2, x.barH2)}>
          {props.title}
        </h2>
        <p id="tour-b" {...sx(null, x.p, x.barP)}>
          {props.body}
        </p>
        <div {...sx(null, x.acts)}>
          <Show when={run.i() > 0}>
            <Button {...sx(null, x.act)} size="sm" onClick={() => run.go(-1)}>
              Back
            </Button>
          </Show>
          <Button {...sx(null, x.act)} size="sm" variant="primary" onClick={() => run.go(1)}>
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}
