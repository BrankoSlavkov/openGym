import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- segmented control --- */
  /* flex, not grid: an absolutely-positioned child of a GRID container is placed
     into a grid area, so the sliding thumb resolved top/bottom against the wrong
     box and overflowed the track. A flex container leaves abspos children on the
     padding box, which is what the thumb needs. */
  seg: {
    position: 'relative',
    display: 'flex',
    background: 'var(--surface-3)',
    borderRadius: '9px',
    padding: '2px',
    isolation: 'isolate',
  },
  segButton: {
    flex: '1 1 0',
    minWidth: '0',
  },
  segLight: { background: 'rgba(118,118,128,.12)' },
  segSel: {
    position: 'absolute',
    zIndex: '0',
    top: '2px',
    bottom: '2px',
    insetInlineStart: '2px',
    width: 'calc((100% - 4px)/var(--n))',
    transform: 'translateX(calc(100% * var(--i)))',
    background: 'var(--surface)',
    borderRadius: '7px',
    boxShadow: '0 3px 8px rgba(0,0,0,.12),0 1px 1px rgba(0,0,0,.06)',
    transition: 'transform var(--med) var(--ease)',
  },
  segSelLight: { background: '#fff' },
  /* Dark: the chosen segment is raised, a step lighter than its track, as on the iPhone. It used to
     be --surface on a --surface-3 track, darker than the track, so the choice read as a dent pressed
     into the control rather than the piece standing on it (design review 1.4.5). */
  segLight2: { background: 'rgba(118,118,128,.24)' },
  segSelLight2: {
    background: '#636366',
    boxShadow: '0 3px 8px rgba(0,0,0,.24),0 1px 1px rgba(0,0,0,.12)',
  },
  segButton2: {
    position: 'relative',
    zIndex: '1',
    padding: '6px 8px',
    fontSize: '.875rem',
    fontWeight: '500',
    letterSpacing: '-.006em',
    color: 'var(--label)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    minHeight: '32px',
    transition: 'opacity var(--fast),transform var(--fast) var(--ease)',
  },
  segIcnButton: { fontSize: 'var(--fs-callout)' },
  segOnButton: {
    color: 'var(--label-2)',
    fontWeight: '400',
  },
  segButtonActive: { transform: 'scale(var(--press-scale))' },
  /* sitting in a list row: shrink to content instead of filling the row. The control never
     shrinks below its labels, so a row whose title and control do not both fit — most translated
     packs at 390px: "Übungs-Animationen" against "Voll · Klein · Aus" — wraps the control onto its
     own line under the title instead of painting it over the title. */
  segInline: {
    flex: 'none',
    minWidth: '132px',
    maxWidth: '100%',
    marginInlineStart: 'auto',
  },
  lrowSegInline: { flexWrap: 'wrap' },
  lrowSegInlineLrowM: { minWidth: 'min(150px,100%)' },
  segRange: { marginBottom: '10px' },
  /* More choices than a phone row holds (Stats → Exercise progress can offer five): each segment as
     wide as its label, the row scrolling sideways inside its track, the chosen one lifted in place.
     Squeezed into fifths, "Top set" broke onto two lines and "Bodyweight" ran out of the track.
     Where the row does fit, the segments still share it out evenly (design review 1.4.5). */
  segSegScroll: {
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  segSegScroll2: { display: 'none' },
  segSegScrollButton: {
    flex: '1 0 auto',
    paddingInline: '12px',
    whiteSpace: 'nowrap',
    borderRadius: '7px',
    transition: 'background var(--fast),opacity var(--fast)',
  },
  segSegScrollSegSel: { display: 'none' },
  segSegScrollOnButton: {
    background: 'var(--surface)',
    boxShadow: '0 3px 8px rgba(0,0,0,.12),0 1px 1px rgba(0,0,0,.06)',
  },
  segSegScrollOnButtonLight: { background: '#fff' },
  segSegScrollOnButtonLight2: { background: '#636366' },
  /* Every segment as wide as the widest label (QA 10-05: with flex:1 1 0 the track was sized by the
     labels' sum but split evenly, so "Compact" / "Versteckt" got less than its own width and
     touched the segment's edge). A grid of equal 1fr columns sizes each to the widest one, so the
     thumb (100%/n) still lines up; the sliding thumb is absolutely positioned with no grid
     placement, so its box is the track's padding box, as in the flex version. */
  segInline2: {
    display: 'grid',
    gridAutoFlow: 'column',
    gridAutoColumns: '1fr',
  },
  segInlineButton: {
    padding: '5px 12px',
    fontSize: 'var(--fs-footnote)',
    minHeight: '28px',
  },
  segInlineSpan: { whiteSpace: 'nowrap' },
  segInlineIcnButton: { fontSize: '.875rem' },
})

export const selectors = [
  [376, ['.seg', selectorStyles.seg, true]],
  [377, ['.seg>button', selectorStyles.segButton]],
  [378, [':root[data-theme="light"] .seg', selectorStyles.segLight]],
  [379, ['.seg-sel', selectorStyles.segSel, true]],
  [380, [':root[data-theme="light"] .seg-sel', selectorStyles.segSelLight]],
  [381, [':root:not([data-theme="light"]) .seg', selectorStyles.segLight2]],
  [382, [':root:not([data-theme="light"]) .seg-sel', selectorStyles.segSelLight2]],
  [383, ['.seg button', selectorStyles.segButton2, true]],
  [384, ['.seg button .icn', selectorStyles.segIcnButton]],
  [385, ['.seg button:not(.on)', selectorStyles.segOnButton]],
  [386, ['.seg button:active', selectorStyles.segButtonActive]],
  [387, ['.seg-inline', selectorStyles.segInline]],
  [388, ['.lrow:has(.seg-inline)', selectorStyles.lrowSegInline]],
  [389, ['.lrow:has(.seg-inline) .lrow-m', selectorStyles.lrowSegInlineLrowM]],
  [390, ['.seg-range', selectorStyles.segRange]],
  [391, ['.seg.seg-scroll', selectorStyles.segSegScroll]],
  [392, ['.seg.seg-scroll::-webkit-scrollbar', selectorStyles.segSegScroll2]],
  [393, ['.seg.seg-scroll>button', selectorStyles.segSegScrollButton]],
  [394, ['.seg.seg-scroll>.seg-sel', selectorStyles.segSegScrollSegSel]],
  [395, ['.seg.seg-scroll>button.on', selectorStyles.segSegScrollOnButton]],
  [396, [':root[data-theme="light"] .seg.seg-scroll>button.on', selectorStyles.segSegScrollOnButtonLight]],
  [397, [':root:not([data-theme="light"]) .seg.seg-scroll>button.on', selectorStyles.segSegScrollOnButtonLight2]],
  [398, ['.seg-inline', selectorStyles.segInline2]],
  [399, ['.seg-inline button', selectorStyles.segInlineButton]],
  [400, ['.seg-inline button span', selectorStyles.segInlineSpan]],
  [401, ['.seg-inline button .icn', selectorStyles.segInlineIcnButton]],
]
