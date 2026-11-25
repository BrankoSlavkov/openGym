import type { StoreState, ProfileState as StoreProfileState } from '../../store/useStore.ts'

/** The store's write (useStore's `update`), as the workout screen's parts are handed it. */
export type Update = StoreState['update']
/** The profile as the store hands it to the screen (useStore's `S`), defaults filled in. */
export type ProfileState = StoreProfileState
