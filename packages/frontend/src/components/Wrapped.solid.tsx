/** @jsxImportSource @solidjs/web */
// "Your year in openGym": the year as full-screen stories, tap or swipe through, every card a
// picture to share. In Solid (migration-plan.md, A6; was Wrapped.tsx). Loaded only when opened
// (WrappedLayer.solid.tsx), so the rest of the year it costs nothing. The numbers come from
// lib/wrapped.js, the words from lib/wrapped-cards.js, the pictures are drawn on the device by the
// same layout (wrapped/wrapped-image.ts). Nothing is sent anywhere.
//
// Getting around: tap the right side (the left in Arabic) or swipe for the next card, the other
// side for the one before, arrow keys on a keyboard, Escape or × to close. Every card is also a
// labelled group a screen reader lands on, with real Previous and Next buttons; with Reduce
// Motion on, the numbers stand still and the cards do not slide.
import { For, Show } from 'solid-js'
import { useUI } from '../store/useUI.ts'
import type { StoryCard } from '../lib/wrapped-cards.ts'
import { monthLabel } from '../lib/month-story.ts'
import { sx } from '../solid/sx.ts'
import { styles as x } from './Wrapped.styles.ts'
import Icon from './Icon.solid.tsx'
import WrappedCard from './wrapped/WrappedCard.solid.tsx'
import { createWrapped } from './wrapped/create-wrapped.solid.ts'
import { wrappedCardImage } from './wrapped/wrapped-image.ts'
import { shareCardSheet } from './wrapped/react-wrapped-parts.ts'

export default function Wrapped() {
  const w = createWrapped()
  const anim = () => [w.still && x.still, w.covered() && x.paused]
  const share = (c: StoryCard) => {
    const body = w.S().body
    const month = w.month()
    const label = w.label()
    shareCardSheet({
      title: 'Share this card',
      toast: (m) => useUI.getState().toast(m),
      name: `opengym-${month || w.year()}-${c.id}.png`,
      shareTitle: `Your ${month ? monthLabel(month) : String(w.year())} in RepLedger`,
      render: (pref) => wrappedCardImage(c, { ...pref, year: label, body }),
    })
  }
  const shareNow = () => {
    const c = w.card()
    if (c) share(c)
  }
  const last = () => w.idx() === w.cards().length - 1
  return (
    <Show when={w.open() && w.data().st && w.card()}>
      <div
        {...sx(['wrapped', w.still && 'still', w.covered() && 'covered'], x.root, ...anim())}
        role="dialog"
        aria-modal="true"
        aria-label={`Your ${w.label()} in RepLedger`}
      >
        <div {...sx(null, x.glow)} aria-hidden="true">
          <i {...sx(null, x.disc, x.disc1, ...anim())} />
          <i {...sx(null, x.disc, x.disc2, ...anim())} />
          <i {...sx(null, x.disc, x.disc3, ...anim())} />
        </div>
        <div {...sx(null, x.top)}>
          <div {...sx('wr-progress', x.progress)} aria-hidden="true">
            <For each={w.cards()}>
              {(_c, n) => (
                <span
                  {...sx(
                    n() < w.idx() ? 'done' : n() === w.idx() ? 'on' : '',
                    x.pip,
                    n() < w.idx() && x.pipDone,
                    n() === w.idx() && x.pipOn,
                    n() === w.idx() && w.rtl && x.pipOnRtl,
                    w.still && x.stillAfter,
                    w.covered() && x.pausedAfter,
                  )}
                />
              )}
            </For>
          </div>
          <div {...sx(null, x.barRow)}>
            <span {...sx('wr-year', x.year)}>{w.label()}</span>
            <button type="button" {...sx(null, x.btn)} onClick={shareNow} aria-label="Share this card">
              <Icon name="share" />
            </button>
            <button type="button" {...sx(null, x.btn)} onClick={w.close} aria-label="Close">
              <Icon name="xmark" />
            </button>
          </div>
        </div>
        <div
          {...sx(null, x.stage)}
          ref={w.setStage}
          tabindex={-1}
          aria-live="polite"
          onPointerDown={w.onDown}
          onPointerUp={w.onUp}
        >
          {/* A new card is a new slide: it slides in, and its numbers count up again. */}
          <Show when={w.card()?.id} keyed>
            {(_id) => (
              <div {...sx(null, x.slide, w.dir() > 0 === w.rtl && x.slideBack, ...anim())}>
                <WrappedCard
                  card={w.card() as StoryCard}
                  index={w.idx()}
                  total={w.cards().length}
                  still={w.still}
                  covered={w.covered()}
                  load={w.data().st?.load ?? {}}
                  body={w.S().body}
                  onHideBody={w.hideBody}
                />
              </div>
            )}
          </Show>
        </div>
        <div {...sx(null, x.foot)}>
          <button
            type="button"
            {...sx(null, x.nav)}
            onClick={w.prev}
            disabled={w.idx() === 0}
            aria-label="Previous card"
          >
            <Icon name={w.rtl ? 'chevronRight' : 'chevronLeft'} />
          </button>
          <Show
            when={last()}
            fallback={
              <button type="button" {...sx(null, x.cta, x.ctaGhost)} onClick={shareNow}>
                <Icon name="share" />
                <span {...sx(null, x.ctaText)}>Share</span>
              </button>
            }
          >
            <button type="button" {...sx(null, x.cta)} onClick={shareNow}>
              <Icon name="share" />
              <span {...sx(null, x.ctaText)}>{w.month() ? 'Share my month' : 'Share my year'}</span>
            </button>
          </Show>
          <Show
            when={last()}
            fallback={
              <button type="button" {...sx(null, x.nav)} onClick={w.next} aria-label="Next card">
                <Icon name={w.rtl ? 'chevronLeft' : 'chevronRight'} />
              </button>
            }
          >
            <button type="button" {...sx(null, x.nav)} onClick={w.close} aria-label="Done">
              <Icon name="check" />
            </button>
          </Show>
        </div>
      </div>
    </Show>
  )
}
