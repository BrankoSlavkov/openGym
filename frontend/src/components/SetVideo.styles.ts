import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  fvFilm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  fvX: {
    color: '#fff',
    opacity: '.5',
    fontSize: '1.75rem',
  },
  fvMsg: {
    position: 'absolute',
    insetInline: '12px',
    bottom: '12px',
    textAlign: 'center',
    color: '#fff',
    fontSize: 'var(--fs-footnote)',
    background: 'rgba(0,0,0,.55)',
    borderRadius: '10px',
    padding: '6px 10px',
    display: { default: null, ':empty': 'none' },
  },
  fvBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    flexWrap: 'wrap',
  },
  fvInline: {
    margin: '2px 0 8px',
  },
  fvSection: {
    marginTop: '4px',
  },
  fvDate: {
    display: 'block',
    fontSize: 'var(--fs-caption)',
    fontWeight: '600',
    marginTop: '4px',
  },
  fvSet: {
    display: 'block',
    fontSize: 'var(--fs-caption2)',
    color: 'var(--label-2)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  fvCompare: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    marginBottom: '8px',
  },
})

export const componentStyles = stylex.create({
  fvSpeed: {
    display: 'inline-flex',
    gap: '4px',
  },
  fvAsk: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexWrap: 'wrap',
    fontSize: '.875rem',
  },
  fvThumb: {
    position: 'relative',
    display: 'block',
    width: '92px',
    height: '122px',
    borderRadius: '10px',
    overflow: 'hidden',
    background: 'var(--surface-2)',
  },
  fvSide: {
    margin: '0',
    minWidth: '0',
  },
})
