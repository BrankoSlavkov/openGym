/** @jsxImportSource @solidjs/web */
// One of the exercise config sheet's rest rows (migration-plan.md, B7): the default rest, no timer, or
// a time of its own, picked from a menu. The wheel opens on the rest that applies now (#735), and 0:00
// on it is no timer. `direct` opens the wheel straight away (a reps set's break between sides, which
// has no default to go back to).
import { createMemo } from 'solid-js'
import { REST_MAX, fmtRest } from '../../../lib/duration.ts'
import { durationSheet } from '../../DurationWheel.solid.tsx'
import { Row } from '../../ui/list.solid.tsx'
import { menuSheet } from '../MenuSheet.solid.tsx'
import type { ConfigDraft } from '../config/progression-core.ts'
import { type RestKeys, restDefault, restOff, restTime } from './config-draft.ts'
import type { ExConfigModel } from './create-ex-config.solid.ts'

export default function RestChoiceRow(props: {
  m: ExConfigModel
  keys: RestKeys
  icon: string
  tint: string
  title: string
  /** The default's label: "Default (2:00)", "Like the work sets". */
  defaultLabel: string
  /** A time of its own wins over "No timer" when both are saved (the work rest); else No timer wins. */
  timeFirst?: boolean
  direct?: boolean
  /** What the wheel opens on. */
  wheel: (c: ConfigDraft) => number
}) {
  const shown = createMemo<'sec' | 'off' | 'default'>(() => {
    const c = props.m.c()
    const sec = c[props.keys.sec]
    const hasSec = sec != null && sec > 0
    const off = c[props.keys.off] === true
    if (props.direct) return hasSec ? 'sec' : 'off'
    return props.timeFirst ? (hasSec ? 'sec' : off ? 'off' : 'default') : off ? 'off' : hasSec ? 'sec' : 'default'
  })
  const value = () =>
    shown() === 'sec' ? fmtRest(props.m.c()[props.keys.sec] ?? 0) : shown() === 'off' ? 'No timer' : props.defaultLabel
  const set = (fn: (x: ConfigDraft, k: RestKeys) => ConfigDraft) => props.m.setC((x) => fn(x, props.keys))
  const pickTime = () =>
    durationSheet({
      title: props.title,
      value: props.wheel(props.m.c()),
      max: REST_MAX,
      off: 'No timer',
      onDone: (v) => set((x, k) => restTime(x, k, v, props.direct ? 'default' : 'off')),
    })
  const open = () => {
    if (props.direct) return pickTime()
    menuSheet({
      title: props.title,
      items: [
        { icon: 'timer', label: props.defaultLabel, on: shown() === 'default', onClick: () => set(restDefault) },
        { icon: 'pause', label: 'No timer', on: shown() === 'off', onClick: () => set(restOff) },
        { icon: 'clock', label: 'Pick a time', on: shown() === 'sec', onClick: pickTime },
      ],
    })
  }
  return (
    <div class="sect-b cfg-rest" style={{ 'margin-bottom': '6px' }}>
      <Row
        icon={props.icon}
        iconTint={props.tint}
        title={props.title}
        accessory="chevron"
        value={value()}
        onClick={open}
      />
    </div>
  )
}
