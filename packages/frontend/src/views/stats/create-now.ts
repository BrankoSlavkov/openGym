import { createMemo, createSignal, onSettled, type Accessor } from 'solid-js'

// The time the fatigue and strength figures are worked out for: taken again once a minute (they
// decay with it) and whenever `data`, the profile they read, changes, not on every tap on the
// screen. Hidden, the minute is not counted; shown again, it is taken at once.
export function createNow(data: Accessor<unknown>): Accessor<number> {
  const [tick, setTick] = createSignal(0)
  onSettled(() => {
    const onTick = () => {
      if (!document.hidden) setTick((n) => n + 1)
    }
    const iv = setInterval(onTick, 60000)
    document.addEventListener('visibilitychange', onTick)
    return () => {
      clearInterval(iv)
      document.removeEventListener('visibilitychange', onTick)
    }
  })
  return createMemo(() => {
    tick()
    data()
    return Date.now()
  })
}
