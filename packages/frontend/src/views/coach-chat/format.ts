import { fmtNum } from '../../lib/format.ts'

export const kfmt = (n: number) => (n >= 10000 ? Math.round(n / 1000) + 'k' : fmtNum(n))
