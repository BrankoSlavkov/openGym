export interface Box<T> {
  current: T
}

export const box = <T>(current: T): Box<T> => ({ current })
