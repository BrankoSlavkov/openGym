import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* a custom exercise's own video (components/CustomMedia.jsx): the same box as a picture, on black
     so a clip that does not fill it is letterboxed like any player */
  exmediaVideo: {
    width: '100%',
    height: '320px',
    objectFit: 'contain',
    display: 'block',
    background: '#000',
  },
  exmediaCompactVideo: { height: '120px' },
  exmediaMiniVideo: { height: '84px' },
  exmedia: { background: '#000' },
  /* a catalogue animation: drawn on white, like the stills next to it */
  exmediaCatvidVideo: { background: '#fff' },
})

export const selectors = [
  [475, ['.exmedia video', selectorStyles.exmediaVideo]],
  [476, ['.exmedia.compact video', selectorStyles.exmediaCompactVideo]],
  [477, ['.exmedia.mini video', selectorStyles.exmediaMiniVideo]],
  [478, ['.exmedia:has(> video)', selectorStyles.exmedia]],
  [479, ['.exmedia video.catvid,.exmedia:has(> video.catvid)', selectorStyles.exmediaCatvidVideo]],
]
