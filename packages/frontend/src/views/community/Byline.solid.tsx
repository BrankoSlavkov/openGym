/** @jsxImportSource @solidjs/web */
import type { SharedItem } from '../../generated/models/index.ts'
import { sharedDay } from '../../lib/shared-library.ts'
import { bylineOf } from '../../lib/shared-items.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'
import Face from './Face.solid.tsx'

export default function Byline(props: { item: SharedItem }) {
  return (
    <span {...sx('com-by', x.by)}>
      <Face by={props.item.by} />
      <span {...sx(null, x.byText)}>{bylineOf(props.item, sharedDay)}</span>
    </span>
  )
}
