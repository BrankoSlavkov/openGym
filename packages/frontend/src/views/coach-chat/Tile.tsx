import { sx } from '../../lib/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import type { ReactNode } from 'react'

const Tile = ({ v, l }: { v: ReactNode; l: string }) => (
  <div {...sx(null, cc.tile)}>
    <div {...sx(null, cc.tileValue)}>{v}</div>
    <div {...sx(null, cc.tileLabel)}>{l}</div>
  </div>
)

export default Tile
