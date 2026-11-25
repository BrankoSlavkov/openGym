import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  wthumbX: {
    position: 'absolute',
    insetInlineEnd: '3px',
    bottom: '3px',
    width: '16px',
    height: '16px',
    borderRadius: '5px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '.625rem',
    background: 'rgba(0,0,0,.55)',
    color: '#fff',
    '--icon-stroke': '2.4',
  },
})
