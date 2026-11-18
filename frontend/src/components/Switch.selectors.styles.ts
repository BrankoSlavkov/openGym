import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- switch --- */
  sw: {
    width: '51px',
    height: '31px',
    borderRadius: '99px',
    background: 'var(--surface-3)',
    flex: 'none',
    padding: '2px',
    display: 'flex',
    alignItems: 'center',
    transition: 'background var(--med) var(--ease)',
  },
  swKnob: {
    width: '27px',
    height: '27px',
    borderRadius: '50%',
    background: '#fff',
    boxShadow: '0 3px 8px rgba(0,0,0,.15),0 1px 1px rgba(0,0,0,.16)',
    transition: 'transform var(--med) var(--ease),width var(--fast) var(--ease)',
  },
  swOn: { background: 'var(--acc)' },
  /* On an accent nearly as light as the knob (an own white or pale yellow, the gold preset) the
     knob gets a hairline ring so it does not vanish into the track. lib/accent.ts sets --knob-ring
     for an own colour; it is transparent everywhere else. */
  swOnKnob: { boxShadow: '0 0 0 1px var(--knob-ring,transparent),0 3px 8px rgba(0,0,0,.15),0 1px 1px rgba(0,0,0,.16)' },
  swOnKnob2: { transform: 'translateX(20px)' },
  swKnobActive: { width: '31px' },
  swOnKnobActive: { transform: 'translateX(16px)' },
  swDisabled: { opacity: '.4' },
})

export const selectors = [
  [368, ['.sw', selectorStyles.sw, true]],
  [369, ['.sw .knob', selectorStyles.swKnob, true]],
  [370, ['.sw.on', selectorStyles.swOn]],
  [371, ['.sw.on .knob', selectorStyles.swOnKnob]],
  [372, ['.sw.on .knob', selectorStyles.swOnKnob2]],
  [373, ['.sw:active .knob', selectorStyles.swKnobActive]],
  [374, ['.sw.on:active .knob', selectorStyles.swOnKnobActive]],
  [375, ['.sw:disabled', selectorStyles.swDisabled]],
]
