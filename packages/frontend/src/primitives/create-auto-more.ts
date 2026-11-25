// Long lists that page with a "Show more" button (the Library, the exercise picker, the muscle
// explorer) load their next page by themselves, the Solid side of lib/use-auto-more.ts: the
// button fires once it comes within about a screen of the viewport (lib/auto-more.ts).
//
// Returns a ref for the button. The button itself stays: for a keyboard, a screen reader or a
// browser without IntersectionObserver it is still the way on. `onMore` is called as it is, so
// whatever it reads is read at that moment.
//
//   const more = createAutoMore(() => setPage((p) => p + 1))
//   <Show when={hasMore()}><button ref={more} onClick={…}>Show more</button></Show>
import { onSettled } from 'solid-js'
import { observeAutoMore } from '../lib/auto-more.ts'

export function createAutoMore(onMore: () => void) {
  let observer: IntersectionObserver | null = null
  // The owner going away stops the watch on whichever button it last had.
  onSettled(() => () => {
    observer?.disconnect()
    observer = null
  })
  // A new button (a <Show> brought it back) replaces the one watched before.
  return (el: Element) => {
    observer?.disconnect()
    observer = observeAutoMore(el, onMore)
  }
}
