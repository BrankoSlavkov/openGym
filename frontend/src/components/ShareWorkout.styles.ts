import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  sharewSwatches: {
    display: { default: 'flex', '::-webkit-scrollbar': 'none' },
    flexWrap: 'wrap',
    gap: '8px',
    padding: '2px 0 4px',
  },
  sharewCpick: {
    position: 'absolute',
    inset: '0',
    opacity: '0',
    width: '100%',
    height: '100%',
    cursor: 'pointer',
    border: '0',
    padding: '0',
  },
  sharewTpl: {
    marginBottom: '10px',
  },
  sharewPhoto: {
    marginBottom: '4px',
  },
  sharewColors: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    margin: '2px 0 14px',
  },
})

export const componentStyles = stylex.create({
  sharewZoom: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    margin: '2px 0 0',
  },
})
