import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* Settings → Icons → Streak flame / freeze (components/StreakIconPicker.jsx). Each icon cell is
     drawn in the colour it will have, so the grid previews the tint too; the picked one gets a ring
     in that colour rather than the accent fill, which would hide it. */
  sipVal: {
    display: 'inline-flex',
    fontSize: 'var(--fs-title3)',
    color: 'var(--frost)',
  },
  sipValFrzGIcn: { '--icon-stroke': '2' },
  sipPLineFlame: { fontSize: 'var(--fs-title2)' },
  sipPLineStreakFreezes: {
    marginInlineStart: 'auto',
    fontSize: 'var(--fs-caption)',
  },
  sipPWeekCalD: {
    aspectRatio: '1',
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
  },
  sipPWeekCalWk: {
    fontSize: 'var(--fs-subhead)',
    cursor: 'default',
  },
  sipCap: { margin: '8px 2px 0' },
  sipH: { margin: '18px 2px 8px' },
  sipCell: { color: 'var(--sip-c,var(--label))' },
  sipCellIcn: { '--icon-stroke': '2' },
  sipCellLight: { color: 'var(--sip-cl,var(--label))' },
  sipCellOn: {
    background: 'var(--surface-2)',
    color: 'var(--sip-c,var(--label))',
    boxShadow: 'inset 0 0 0 2px var(--sip-c,var(--acc))',
  },
  sipE: {
    fontSize: 'var(--fs-title2)',
    borderRadius: '11px',
  },
  sipEOn: { boxShadow: 'inset 0 0 0 2px var(--acc)' },
  sipBad: {
    marginTop: '6px',
    color: 'var(--red-ink)',
  },
})

export const selectors = [
  [896, ['.sip-val', selectorStyles.sipVal]],
  [897, ['.sip-val .frz-g .icn', selectorStyles.sipValFrzGIcn]],
  [898, ['.sip-p-line .flame', selectorStyles.sipPLineFlame]],
  [899, ['.sip-p-line .streak-freezes', selectorStyles.sipPLineStreakFreezes]],
  [900, ['.sip-p-week .cal-d', selectorStyles.sipPWeekCalD]],
  [901, ['.sip-p-week .cal-wk', selectorStyles.sipPWeekCalWk]],
  [902, ['.sip-cap', selectorStyles.sipCap]],
  [903, ['.sip-h', selectorStyles.sipH]],
  [904, ['.sip-cell', selectorStyles.sipCell]],
  [905, ['.sip-cell .icn', selectorStyles.sipCellIcn]],
  [906, [':root[data-theme="light"] .sip-cell', selectorStyles.sipCellLight]],
  [907, ['.sip-cell.on', selectorStyles.sipCellOn]],
  [908, ['.sip-e', selectorStyles.sipE]],
  [909, ['.sip-e.on', selectorStyles.sipEOn]],
  [910, ['.sip-bad', selectorStyles.sipBad]],
]
