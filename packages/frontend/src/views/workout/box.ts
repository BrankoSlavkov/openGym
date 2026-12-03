// A mutable cell the workout's plain cores read and write: React's useRef object and a plain
// `{ current }` the Solid primitives keep have the same shape, so a core takes either.
export interface Box<T> {
  current: T
}

/** A fresh box, for the Solid side (React has useRef). */
export const box = <T>(current: T): Box<T> => ({ current })
