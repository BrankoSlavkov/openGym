// The Show more button fires when it comes within about one screen of the viewport. In a sheet
// it fires when the button scrolls into view within the sheet.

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
