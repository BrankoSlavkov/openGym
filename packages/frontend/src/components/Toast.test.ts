// Where the toast sits (Toast.selectors.styles.ts): above the tab bar, lower in a running workout
// (no tab bar), and above the rest bar when that is docked at the bottom.
import appCss from 'virtual:opengym-selector-css'
import { describe, expect, it } from 'vite-plus/test'

const varIn = (selector: string) => {
  const esc = selector.replace(/[.#]/g, '\\$&')
  return appCss.match(new RegExp(`(?:^|\\n|\\})${esc}\\{[^}]*--toast-bottom:([^;}]+)`))?.[1]?.trim()
}

describe('the toast position', () => {
  it('clears the tab bar, and moves down where there is none', () => {
    expect(varIn('#toast-host')).toBe('calc(96px + var(--sab))')
    expect(varIn('body.no-tabbar #toast-host')).toBe('calc(24px + var(--sab))')
    expect(varIn('body.no-tabbar.resting #toast-host')).toBe('calc(100px + var(--sab))')
  })
})
