// What vite.config.ts writes into the built sw.js. Kept here so the worker's tests can
// stamp a copy exactly the way a build does.

// Everything split off and loaded on demand (the English steps and descriptions, the photo and
// video ingest, the local Coach) is fetched at install: offline it was simply missing until the
// page had needed it once with a network, and the first photo after an update, added at the
// gym, failed.

/** The built files the worker fetches at install besides what index.html names: every chunk and
 *  stylesheet, as './assets/…' the way index.html writes them. */
export function lazyAssets(bundle: Record<string, unknown>): string[] {
  const out = []
  for (const file of Object.keys(bundle)) {
    if (!/\.(?:js|css)$/.test(file)) continue
    out.push('./' + file)
  }
  return out.sort()
}

/** The worker with its build stamp and its list in place of the two placeholders. */
export function stampSw(source: string, { stamp, lazy = [] }: { stamp: string; lazy?: string[] }): string {
  return source
    .replace('__BUILD__', () => stamp)
    .replace("'__LAZY__'", () => JSON.stringify(JSON.stringify(lazy)))
}
