// Which full-screen story (components/Wrapped.jsx) is open, if any: Your year (`year`), opened from
// the Home card, Stats, the December notification or #/stats?wrapped=2026, or Your month (`month`,
// 'YYYY-MM', v1.4.5: Stats, the month's recap sheet or #/stats?month=2026-10). Not persisted.
import { create } from '../store/create-store.ts'

const YM = /^\d{4}-\d{2}$/

interface WrappedUIState {
  year: number | null
  /** 'YYYY-MM'. */
  month: string | null
  open: (year: unknown) => void
  openMonth: (ym: unknown) => void
  close: () => void
}

export const useWrappedUI = create<WrappedUIState>((set) => ({
  year: null,
  month: null,
  open: (year) => set({ year: typeof year === 'number' && Number.isInteger(year) ? year : null, month: null }),
  openMonth: (ym) => set({ month: typeof ym === 'string' && YM.test(ym) ? ym : null, year: null }),
  close: () => set({ year: null, month: null }),
}))
export const openWrapped = (year: unknown): void => useWrappedUI.getState().open(year)
export const openMonthStory = (ym: unknown): void => useWrappedUI.getState().openMonth(ym)
