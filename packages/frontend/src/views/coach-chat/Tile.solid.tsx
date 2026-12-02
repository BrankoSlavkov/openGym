/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'

export default function Tile(props: { v: string | number | undefined; l: string }) {
  return (
    <div {...sx(null, cc.tile)}>
      <div {...sx(null, cc.tileValue)}>{props.v}</div>
      <div {...sx(null, cc.tileLabel)}>{props.l}</div>
    </div>
  )
}
