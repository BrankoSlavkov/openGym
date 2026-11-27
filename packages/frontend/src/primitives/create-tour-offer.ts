// The app shell's side of the first-run question ("Want a 1-minute tour?" / "Finish the tour?"),
// the Solid side of useTourOffer (lib/tour-offer.ts): asks once per start, after the first setup,
// in the first idle moment. watchTourOffer in lib/tour-offer.ts does the watching for that moment.
//
// The store's state comes in as accessors (the stores are not Solid yet): `S()` the profile, and
// `synced()` whether its copy is the account's own (no user, or a sync that has landed).
import { createEffect, createMemo } from 'solid-js'
import { offerDue, watchTourOffer } from '../lib/tour-offer.ts'
import type { AppState } from '../lib/domain-types.ts'

type TourOfferSources = {
  S: () => AppState | null | undefined
  synced: () => boolean
  /** Fetches the question's chunk first, so nothing can be tapped between the decision and the card. */
  preload?: () => unknown
}

export function createTourOffer(ready: () => boolean, { S, synced, preload }: TourOfferSources): void {
  let asked = false
  const isSynced = createMemo(synced)
  // offerDue reads the record and the store as they are; the profile and its sync state changing
  // are what make it worth asking again.
  const due = createMemo(() => {
    isSynced()
    return ready() && !asked && !!S() && !!offerDue()
  })
  // One number for both (0 not due, 1 due, 2 due and synced): a new sync state restarts the watch,
  // and an array here would be a new value on every run.
  createEffect(
    () => (due() ? (isSynced() ? 2 : 1) : 0),
    (key) => {
      if (!key || asked) return
      return watchTourOffer({
        onAsked: () => {
          asked = true
        },
        preload,
      })
    },
  )
}
