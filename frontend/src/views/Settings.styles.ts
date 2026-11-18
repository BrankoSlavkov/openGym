import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  spNav: {
    display: 'grid',
    gridTemplateColumns: 'minmax(max-content,1fr) minmax(0,max-content) minmax(0,1fr)',
    alignItems: 'center',
    columnGap: '6px',
    minHeight: '44px',
    margin: '4px -6px 10px',
  },
  spTitle: {
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 'var(--fs-body)',
    lineHeight: '1.2',
    margin: '0',
    overflow: 'hidden',
    overflowWrap: 'anywhere',
    WebkitHyphens: 'auto',
    hyphens: 'auto',
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: '2',
    lineClamp: '2',
    textWrap: 'balance',
  },
  spRootTitle: {
    fontSize: 'var(--fs-large)',
    lineHeight: 'var(--lh-tight)',
    fontWeight: '700',
    letterSpacing: 'var(--ls-large)',
    margin: '2px 0 10px',
  },
  spSearch: {
    marginBottom: '18px',
  },
  spEmpty: {
    color: 'var(--label-2)',
    textAlign: 'center',
    padding: '28px 12px',
    lineHeight: '1.4',
  },
  swatchInput: {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    opacity: '0',
    border: '0',
    padding: '0',
    margin: '0',
    borderRadius: '50%',
    cursor: 'pointer',
    WebkitAppearance: 'none',
    appearance: 'none',
  },
  acctId: {
    fontFamily: 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
    fontSize: 'var(--fs-caption)',
    overflowWrap: 'anywhere',
  },
})

export const componentStyles = stylex.create({
  efftbl: {
    background: 'var(--surface)',
    borderRadius: 'var(--r-lg)',
    overflow: 'hidden',
    margin: '14px 0 12px',
  },
})
