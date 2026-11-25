import { useEffect, useMemo, useState } from 'react'

// The time the fatigue and strength figures are worked out for: taken again once a minute (they
// decay with it) and whenever the data they read changes, but not on every render. It used to be
// Date.now() of each render, so every useMemo below that depends on it ran again on any tap on
// this screen (a chip, a week arrow): the whole history walked twice per tap. Hidden, the minute
// is not counted; shown again, it is taken at once.
export function useNow(...data: unknown[]) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const onTick = () => {
      if (!document.hidden) setTick((n) => n + 1)
    }
    const iv = setInterval(onTick, 60000)
    document.addEventListener('visibilitychange', onTick)
    return () => {
      clearInterval(iv)
      document.removeEventListener('visibilitychange', onTick)
    }
  }, [])
  return useMemo(() => Date.now(), [tick, ...data])
}
