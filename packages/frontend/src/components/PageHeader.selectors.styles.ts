import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* large title, the way a nav bar does it */
  hdr: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: '12px',
    margin: '8px 0 18px',
  },
  /* The title block gives way, the button on the right never does: a flex item will not shrink
     below its longest word, so "Упражнения" at 34px or "Hi Bartholomew_Jones" used to push the
     gear / "By muscle" past the screen edge. Two things follow from letting it shrink. Below 420px
     — every phone width we test — the title drops a step to 30px, because the 95 to 125px the
     Library button leaves the Polish and Russian titles is less than half of "Ćwiczenia" or
     "Упражнения" at 34px and they came apart into three lines; at 30px all 14 packs take two at
     most. And a word that still does not fit is broken with overflow-wrap:break-word, which moves
     the whole word to the next line first and breaks it only if it does not fit there either —
     `anywhere` broke "Bartholomew_Jones" mid-word even at 412px, where a line of its own was
     waiting for it. hyphens:auto goes with them: the hyphen costs a character's worth of width in
     a box this tight, and that is what turned "Упражнения" into "Упра / жнен / ия". */
  hdrDiv: { minWidth: '0' },
  hdrBtn: { flex: 'none' },
  hdrHdrActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flex: 'none',
  },
  hdrH1: {
    fontSize: 'var(--fs-large)',
    lineHeight: 'var(--lh-tight)',
    fontWeight: '700',
    letterSpacing: 'var(--ls-large)',
    overflowWrap: 'break-word',
  },
  hdrSub: {
    color: 'var(--label-2)',
    fontSize: 'var(--fs-subhead)',
    letterSpacing: '-.006em',
    marginTop: '4px',
  },
  /* Library: the count line runs under the title row at full width instead of beside the "By muscle"
     button, which left it ~200px on a phone: the catalogue count plus your own exercises stays one
     line in every language. The ellipsis is only the safety net (the strings are kept short), and
     text-overflow follows the text direction, so Arabic clips on its own end. */
  hdrLibHdr: {
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: '0',
  },
  hdrSubLibCount: {
    flex: '1 0 100%',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  hdrSubLibCountUnder360: {
    whiteSpace: 'normal',
    overflow: 'visible',
    textOverflow: 'clip',
  },
  /* With the Community button (LIBRARY=on) three buttons share the row: at 360 px "By muscle" broke
     in two and Ladders ran off the screen (full QA 146). Each keeps one line, and the row wraps. */
  hdrLibHdrLibHdrBtns: {
    flexWrap: 'wrap',
    rowGap: '6px',
    minWidth: '0',
  },
  hdrLibHdrBtnsBtn: { whiteSpace: 'nowrap' },
})

export const selectors = [
  [67, ['.hdr', selectorStyles.hdr]],
  [68, ['.hdr>div', selectorStyles.hdrDiv]],
  [69, ['.hdr>.btn', selectorStyles.hdrBtn]],
  [70, ['.hdr>.hdr-actions', selectorStyles.hdrHdrActions]],
  [71, ['.hdr h1', selectorStyles.hdrH1]],
  [73, ['.hdr .sub', selectorStyles.hdrSub]],
  [74, ['.hdr.lib-hdr', selectorStyles.hdrLibHdr]],
  [75, ['.hdr.lib-hdr>.sub.lib-count', selectorStyles.hdrSubLibCount]],
  [76, ['@media (max-width:360px)', [['.hdr.lib-hdr>.sub.lib-count', selectorStyles.hdrSubLibCountUnder360]]]],
  [77, ['.hdr.lib-hdr .lib-hdr-btns', selectorStyles.hdrLibHdrLibHdrBtns]],
  [78, ['.hdr.lib-hdr .lib-hdr-btns .btn', selectorStyles.hdrLibHdrBtnsBtn]],
]
