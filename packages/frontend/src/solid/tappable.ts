// A non-button element that acts as one (Solid side of lib/use-sheet-keyboard.ts tappable): role,
// tab stop, click, and Enter or Space from the keyboard. Spread it: <div {...tappable(fn)} />.
export function tappable(onClick?: ((e: MouseEvent | KeyboardEvent) => void) | null) {
  if (!onClick) return {}
  return {
    role: 'button',
    tabindex: 0,
    onClick,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target !== e.currentTarget) return // a nested control handles its own keys
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onClick(e)
      }
    },
  } as const
}
