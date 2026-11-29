/** @jsxImportSource @solidjs/web */
import { createMemo } from 'solid-js'
import type { CustomExerciseName, MemberFlag } from '../../lib/trainer-core.ts'
import { flagText } from '../../lib/trainer-core.ts'
import Icon from '../Icon.solid.tsx'

export function FlagPill(props: { f: MemberFlag; exNames?: CustomExerciseName[] }) {
  const x = createMemo(() => flagText(props.f, props.exNames))
  return (
    <span class={'tr-pill ' + x().tone}>
      <Icon name={x().icon} />
      {x().text}
    </span>
  )
}
