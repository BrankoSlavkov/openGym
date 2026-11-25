// The "Show more" button that loads the next page by itself, without a framework: shared by
// lib/use-auto-more.ts (React) and primitives/create-auto-more.ts (Solid). The button fires once
// it comes within about a screen of the viewport, so scrolling through the catalogue never stops
// at it. Inside a sheet the sheet's own scroll clips the button, so there it fires as the button
// scrolls into view.

/** Watches `el` and calls `onMore()` each time it comes near. null (nothing watched) without
 *  IntersectionObserver: the button itself is the way on there. */
export function observeAutoMore(el: Element, onMore: () => void): IntersectionObserver | null {
  if (typeof IntersectionObserver !== 'function') return null
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) onMore()
    },
    { rootMargin: '0px 0px 100% 0px' },
  )
  observer.observe(el)
  return observer
}
