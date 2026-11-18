// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
// "Your year in openGym": the year as full-screen stories, tap or swipe through, every card a
// picture to share. Loaded only when opened (App.tsx), so the rest of the year it costs nothing.
// The numbers come from lib/wrapped.js, the words from lib/wrapped-cards.js, the pictures are
// drawn on the device by the same layout (components/ShareCard.jsx). Nothing is sent anywhere.
//
// Getting around: tap the right side (the left in Arabic) or swipe for the next card, the other
// side for the one before, arrow keys on a keyboard, Escape or × to close. Every card is also a
// labelled group a screen reader lands on, with real Previous and Next buttons; with Reduce
// Motion on, the numbers stand still and the cards do not slide.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { useWrappedUI } from '../lib/wrapped-ui.ts'
import { yearStats, withYear, wrappedOf } from '../lib/wrapped.ts'
import { wrappedCards, layoutWrappedCard, drawWrappedCard } from '../lib/wrapped-cards.ts'
import { monthStats, monthCards, monthLabel, monthExtras, monthRange } from '../lib/month-story.ts'
import { useNutritionLink } from './SisterApps.tsx'
import { daysIn } from '../lib/sister-nutrition.ts'
import { todayISO } from '../lib/format.ts'
import { cardPalette } from '../lib/card-draw.ts'
import { makeCanvas, toPng, currentAccent, isRtl } from '../lib/share-image.ts'
import { viewAspect, CARD_FONT } from '../lib/workout-card.ts'
import { reducedMotion } from '../lib/use-swipe-row.ts'
import Icon from './Icon.tsx'
import BodyMap from './BodyMap.tsx'
import ShareCardSheet from './ShareCard.tsx'
import { sx } from '../lib/sx.ts'
import { styles as x } from './Wrapped.styles.ts'

/** A card's picture: the card laid out on a 9:16 or 1:1 canvas, PNG. */
async function wrappedCardImage(card, { format, style, year, body }) {
  const colors = cardPalette(style, currentAccent())
  const geometry = card.map ? (await import('../lib/body-geometry.ts')).default : null
  const shape = geometry && (geometry[body] || geometry.male)
  const probe = makeCanvas(1, 1, CARD_FONT)
  if (!probe) return null
  const layout = layoutWrappedCard(card, {
    measure: probe.measure,
    format,
    rtl: isRtl(),
    year,
    map: shape ? { aspect: viewAspect(shape.front) } : null,
  })
  const c = makeCanvas(layout.width, layout.height, CARD_FONT)
  if (!c) return null
  drawWrappedCard(c.ctx, layout, colors, shape ? { body: shape, levels: card.map } : null)
  return toPng(c.canvas)
}

// The big number counting up to itself as its card comes in: whole numbers only, never with
// Reduce Motion, and the final text is always the card's own (formatted) one.
function useCountUp(target, key, still) {
  const [v, setV] = useState(still || !Number.isInteger(target) ? null : 0)
  useEffect(() => {
    if (still || !Number.isInteger(target) || target <= 1) {
      setV(null)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const dur = Math.min(1400, 500 + target * 6)
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur)
      const eased = 1 - Math.pow(1 - p, 3)
      if (p >= 1) {
        setV(null)
        return
      }
      setV(Math.round(target * eased))
      raf = requestAnimationFrame(step)
    }
    setV(0)
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, key, still])
  return v
}

function Card({ card, index, total, still, covered, st, body, onHideBody }) {
  const anim = [still && x.still, covered && x.paused]
  const up = [x.up, ...anim]
  const count = useCountUp(card.num, card.id, still)
  const nfmt = (n) => {
    try {
      return new Intl.NumberFormat('en-GB').format(n)
    } catch {
      return String(n)
    }
  }
  return (
    <div
      {...sx(['wr-card', 'wr-' + card.id], x.card)}
      role="group"
      aria-roledescription="Card"
      aria-label={`${index + 1} of ${total}`}
    >
      <div {...sx(null, x.kicker, ...up)} style={{ '--d': 0 }}>
        {card.kicker}
      </div>
      <div {...sx('wr-body', x.body, ...up)}>
        {card.bigKind === 'number' && card.big && (
          <div {...sx(null, x.big, card.id === 'intro' && x.bigIntro, ...up)} style={{ '--d': 1 }}>
            <span className="wr-num" aria-hidden={count != null ? 'true' : undefined}>
              {count != null ? nfmt(count) : card.big}
            </span>
            {count != null && <span className="vh">{card.big}</span>}
            {card.unit && <span {...sx(null, x.unit)}> {card.unit}</span>}
          </div>
        )}
        {card.bigKind === 'text' && card.big && (
          <div {...sx(null, x.bigText, card.id === 'personality' && x.bigTextPersonality, ...up)} style={{ '--d': 1 }}>
            {card.big}
          </div>
        )}
        {card.title && (
          <div {...sx(null, x.title, card.bigKind === 'none' && x.titleLg, ...up)} style={{ '--d': 2 }}>
            {card.title}
          </div>
        )}
        {(card.lines || []).map((line, i) => (
          <div key={i} {...sx(null, x.line, ...up)} style={{ '--d': 3 + i }}>
            {line}
          </div>
        ))}
        {card.map && (
          <div {...sx(null, x.map, ...up)} style={{ '--d': 4 }} aria-hidden="true">
            <BodyMap load={st.load} body={body} className={sx(null, x.mapBody).className} />
          </div>
        )}
        {card.bars && (
          <div {...sx(null, x.bars, ...up)} style={{ '--d': 4 }} aria-hidden="true">
            {card.bars.map((n, i) => {
              const max = Math.max(1, ...card.bars)
              const peak = i === card.barPeak
              return (
                <div key={i} {...sx(null, x.bar)}>
                  <i
                    {...sx(null, x.barFill, peak && x.barFillPeak, ...anim)}
                    style={{ height: Math.max(6, (n / max) * 100) + '%', '--b': i }}
                  />
                  <span {...sx(null, x.barLabel, peak && x.barLabelPeak)}>
                    {(card.barLabels?.[i] || '').slice(0, 1)}
                  </span>
                </div>
              )
            })}
          </div>
        )}
        {card.tiles && (
          <div {...sx(null, x.tiles, ...up)} style={{ '--d': 3 }}>
            {[...card.tiles.filter((x) => !x.wide), ...card.tiles.filter((x) => x.wide)].map((tile, i) => (
              <div key={i} {...sx(null, x.tile, tile.wide && x.tileWide, ...anim)} style={{ '--t': i }}>
                <div {...sx(null, x.tileLabel)}>{tile.label}</div>
                <div {...sx(null, x.tileValue)}>{tile.value}</div>
              </div>
            ))}
          </div>
        )}
        {card.hideable && (
          <button
            type="button"
            {...sx('wr-hide', x.hide, ...up)}
            style={{ '--d': 6 }}
            onClick={(e) => {
              e.stopPropagation()
              onHideBody()
            }}
          >
            Leave body weight out of my year
          </button>
        )}
      </div>
    </div>
  )
}

export default function Wrapped() {
  const year = useWrappedUI((s) => s.year)
  // Your month (v1.4.5, lib/month-story.js): the same stories for one calendar month.
  const month = useWrappedUI((s) => s.month)
  const close = useWrappedUI((s) => s.close)
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const st = useMemo(
    () => (month ? monthStats(S, month, todayISO()) : year ? yearStats(S, year) : null),
    [year, month, S.workouts, S.bodyweight, S.unit, S.weekStart, S.wrappedBody, S.exUnit],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  // The month's runs and matches, and openNutrition's days when this device is linked (gm-hooks).
  const mRange = month ? monthRange(month, todayISO()) : null
  const food = useNutritionLink(mRange)
  const foodDays = mRange && food && food.show.story !== false ? daysIn(food, mRange.from, mRange.to) : null
  const extras = useMemo(
    () => (month ? monthExtras(S, month, foodDays) : null),
    [month, S.activities, S.unit, food?.at, food?.show?.story],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  const cards = useMemo(() => (month ? monthCards(st, S, extras) : wrappedCards(st, S)), [st, extras]) // eslint-disable-line react-hooks/exhaustive-deps
  const open = month || year
  const label = month ? monthLabel(month) : String(year)
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const still = useMemo(() => reducedMotion(), [])
  // A sheet on top (Share) pauses the drifting glow: on phones it kept the GPU busy and the
  // picture took seconds to draw (#1103).
  const covered = useUI((s) => s.sheets.length > 0)
  const rtl = isRtl()
  const root = useRef(null)
  const stage = useRef(null)
  const back = useRef(null)
  const idx = Math.min(i, Math.max(0, cards.length - 1))
  const card = cards[idx]

  // Opened once is enough for the Home card to go (lib/wrapped.js homeCardYear).
  useEffect(() => {
    if (!year || !st || month) return
    if (!wrappedOf(S).opened.includes(year))
      update((s) => {
        s.wrapped = withYear(s, 'opened', year)
      })
  }, [year, !!st]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setI(0)
  }, [year, month])
  // Focus moves in, the page under it stops scrolling, and focus goes back where it was after.
  useEffect(() => {
    if (!open) return
    back.current = document.activeElement
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
      try {
        back.current?.focus?.()
      } catch {
        /* gone */
      }
    }
  }, [open])
  useEffect(() => {
    stage.current?.focus?.({ preventScroll: true })
  }, [idx, open])

  const go = (d) => {
    setDir(d)
    setI((x) => {
      const n = Math.min(cards.length - 1, Math.max(0, Math.min(x, cards.length - 1) + d))
      return n
    })
  }
  const next = () => {
    if (idx >= cards.length - 1) return
    go(1)
  }
  const prev = () => go(-1)
  const sheetOpen = () => useUI.getState().sheets.length > 0
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (sheetOpen()) return
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        rtl ? prev() : next()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        rtl ? next() : prev()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // A tap on the far side goes back, anywhere else forward; a swipe goes the way it was swiped.
  const touch = useRef(null)
  const onDown = (e) => {
    touch.current = { x: e.clientX, y: e.clientY, t: Date.now() }
  }
  const onUp = (e) => {
    const s = touch.current
    touch.current = null
    if (!s || e.target.closest?.('button')) return
    const dx = e.clientX - s.x,
      dy = e.clientY - s.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      dx < 0 !== rtl ? next() : prev()
      return
    }
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return
    const box = stage.current?.getBoundingClientRect()
    if (!box) return
    const atStart = rtl ? e.clientX > box.right - box.width / 3 : e.clientX < box.left + box.width / 3
    atStart ? prev() : next()
  }

  if (!open || !st || !card) return null
  const share = (c) => {
    const body = S.body
    useUI
      .getState()
      .openSheet((closeSheet) => (
        <ShareCardSheet
          title="Share this card"
          close={closeSheet}
          toast={(m) => useUI.getState().toast(m)}
          name={`opengym-${month || year}-${c.id}.png`}
          shareTitle={`Your ${month ? monthLabel(month) : String(year)} in openGym`}
          render={(pref) => wrappedCardImage(c, { ...pref, year: label, body })}
        />
      ))
  }
  const hideBody = () =>
    update((s) => {
      s.wrappedBody = false
    })
  const last = idx === cards.length - 1
  const anim = [still && x.still, covered && x.paused]
  return (
    <div
      {...sx(['wrapped', still && 'still', covered && 'covered'], x.root, ...anim)}
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={`Your ${label} in openGym`}
    >
      <div {...sx(null, x.glow)} aria-hidden="true">
        <i {...sx(null, x.disc, x.disc1, ...anim)} />
        <i {...sx(null, x.disc, x.disc2, ...anim)} />
        <i {...sx(null, x.disc, x.disc3, ...anim)} />
      </div>
      <div {...sx(null, x.top)}>
        <div {...sx('wr-progress', x.progress)} aria-hidden="true">
          {cards.map((c, n) => (
            <span
              key={c.id}
              {...sx(
                n < idx ? 'done' : n === idx ? 'on' : '',
                x.pip,
                n < idx && x.pipDone,
                n === idx && x.pipOn,
                n === idx && rtl && x.pipOnRtl,
                still && x.stillAfter,
                covered && x.pausedAfter,
              )}
            />
          ))}
        </div>
        <div {...sx(null, x.barRow)}>
          <span {...sx('wr-year', x.year)}>{label}</span>
          <button type="button" {...sx(null, x.btn)} onClick={() => share(card)} aria-label="Share this card">
            <Icon name="share" />
          </button>
          <button type="button" {...sx(null, x.btn)} onClick={close} aria-label="Close">
            <Icon name="xmark" />
          </button>
        </div>
      </div>
      <div
        {...sx(null, x.stage)}
        ref={stage}
        tabIndex={-1}
        aria-live="polite"
        onPointerDown={onDown}
        onPointerUp={onUp}
      >
        <div key={card.id} {...sx(null, x.slide, dir > 0 === rtl && x.slideBack, ...anim)}>
          <Card
            card={card}
            index={idx}
            total={cards.length}
            still={still}
            covered={covered}
            st={st}
            body={S.body}
            onHideBody={hideBody}
          />
        </div>
      </div>
      <div {...sx(null, x.foot)}>
        <button type="button" {...sx(null, x.nav)} onClick={prev} disabled={idx === 0} aria-label="Previous card">
          <Icon name={rtl ? 'chevronRight' : 'chevronLeft'} />
        </button>
        {last ? (
          <button type="button" {...sx(null, x.cta)} onClick={() => share(card)}>
            <Icon name="share" />
            <span {...sx(null, x.ctaText)}>{month ? 'Share my month' : 'Share my year'}</span>
          </button>
        ) : (
          <button type="button" {...sx(null, x.cta, x.ctaGhost)} onClick={() => share(card)}>
            <Icon name="share" />
            <span {...sx(null, x.ctaText)}>Share</span>
          </button>
        )}
        {last ? (
          <button type="button" {...sx(null, x.nav)} onClick={close} aria-label="Done">
            <Icon name="check" />
          </button>
        ) : (
          <button type="button" {...sx(null, x.nav)} onClick={next} aria-label="Next card">
            <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} />
          </button>
        )}
      </div>
    </div>
  )
}
