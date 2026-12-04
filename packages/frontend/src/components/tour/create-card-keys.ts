// The tour card's keys (migration-plan.md, A6; was useCardKeys in Tour.tsx): Tab stays inside the
// card unless the stop hands the screen over (`trap()` false), and Escape closes.
import { onSettled } from 'solid-js'

export function createCardKeys(
  card: () => HTMLElement | undefined,
  onEscape: () => void,
  trap: () => boolean = () => true,
): void {
  onSettled(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onEscape()
        return
      }
      const el = card()
      if (e.key !== 'Tab' || !el || !trap()) return
      const f = [...el.querySelectorAll<HTMLButtonElement>('button:not([disabled])')]
      const first = f[0],
        last = f[f.length - 1]
      if (!first || !last) return
      const inside = el.contains(document.activeElement)
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  })
}
