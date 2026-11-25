import type { Window as HappyWindow } from 'happy-dom'

type IntersectionFixture = Pick<IntersectionObserverEntry, 'isIntersecting'> & Partial<IntersectionObserverEntry>

/** A browser observer whose delivery is controlled by the test. */
export class IntersectionObserverFixture implements IntersectionObserver {
  readonly els = new Set<Element>()
  readonly root: Element | Document | null
  readonly rootMargin: string
  readonly scrollMargin: string
  readonly thresholds: readonly number[]
  readonly cb: (entries: IntersectionFixture[]) => void

  constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit = {}) {
    this.root = options.root ?? null
    this.rootMargin = options.rootMargin ?? '0px'
    this.scrollMargin = options.scrollMargin ?? '0px'
    this.thresholds = Array.isArray(options.threshold) ? options.threshold : [options.threshold ?? 0]
    this.cb = (entries) => callback(entries.map((entry): IntersectionObserverEntry => {
      const target = entry.target ?? this.els.values().next().value ?? document.createElement('div')
      const bounds = target.getBoundingClientRect()
      return {
        target, time: performance.now(), rootBounds: null,
        boundingClientRect: bounds, intersectionRect: bounds,
        intersectionRatio: entry.isIntersecting ? 1 : 0,
        ...entry,
      }
    }), this)
  }

  observe(target: Element): void { this.els.add(target) }
  unobserve(target: Element): void { this.els.delete(target) }
  disconnect(): void { this.els.clear() }
  takeRecords(): IntersectionObserverEntry[] { return [] }
}

/** The reduced-motion fixtures still provide the complete browser query interface. */
export function mediaQueryFixture(matches: boolean, media = ''): MediaQueryList {
  return Object.assign(new EventTarget(), {
    matches, media, onchange: null,
    addListener(_callback: Parameters<MediaQueryList['addListener']>[0]): void {},
    removeListener(_callback: Parameters<MediaQueryList['removeListener']>[0]): void {},
  })
}

/** happy-dom is installed by the test environment, outside the native Window declaration. */
export function happyDOMControls(): HappyWindow['happyDOM'] {
  if (!('happyDOM' in window)) throw new Error('This test requires happy-dom')
  return window.happyDOM as HappyWindow['happyDOM']
}
