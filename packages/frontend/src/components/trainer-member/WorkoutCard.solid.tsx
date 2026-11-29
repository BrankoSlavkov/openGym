/** @jsxImportSource @solidjs/web */
import { componentStyles } from '../TrainerMember.styles.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerMember.styles.ts'
import { createSignal, createMemo, For, Show } from 'solid-js'
import type { MemberDetail, ProjectedEntry, ProjectedWorkout, TrainerComment } from '../trainer-types.ts'
import { fmtDate, fmtNum } from '../../lib/format.ts'
import { exName } from '../../lib/trainer-core.ts'
import { Button } from '../ui.solid.ts'
import Icon from '../Icon.solid.tsx'
import type { WorkoutHandler } from './types.ts'

function bestSet(e: ProjectedEntry) {
  let best: { w: number; r: number } | null = null
  for (const s of e.sets || []) {
    if (s.phase === 'warmup' || s.warmup) continue
    const w = s.sides ? Math.max(Number(s.sides.L?.w) || 0, Number(s.sides.R?.w) || 0) : Number(s.w) || 0
    const r = s.sides ? Math.max(Number(s.sides.L?.r) || 0, Number(s.sides.R?.r) || 0) : Number(s.r) || 0
    if (!best || w * (1 + r / 30) > best.w * (1 + best.r / 30)) best = { w, r }
  }
  return best
}

export function WorkoutCard(props: {
  w: ProjectedWorkout
  d: MemberDetail
  comments: TrainerComment[]
  onComment: WorkoutHandler
  onEdit: WorkoutHandler
}) {
  const [open, setOpen] = createSignal(false)
  const mine = createMemo(() => props.comments.filter((c) => c.workoutId === String(props.w.id)))
  return (
    <div class="tr-card tr-wo">
      <button
        class={sx('tr-wo-h', componentStyles.trWoH).class}
        onClick={() => setOpen(!open())}
        aria-expanded={open() ? 'true' : 'false'}
      >
        <span class={sx('tr-wo-d', styles.trWoD).class}>{fmtDate(props.w.d)}</span>
        <span class={sx('tr-wo-n', styles.trWoN).class}>{props.w.name || 'Workout'}</span>
        <span class={sx('tr-wo-m', styles.trWoM).class}>
          {[
            props.w.mins ? `${props.w.mins} min` : null,
            props.w.volume ? `${fmtNum(props.w.volume)} ${props.d.unit}` : null,
            `${props.w.sets} sets`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
        <Show when={props.w.prs && props.w.prs?.length > 0}>
          <span class="tr-pill good">
            <Icon name="trophy" />
            {`PRs: ${props.w.prs?.length}`}
          </span>
        </Show>
        <Icon name={open() ? 'chevronUp' : 'chevronDown'} class={sx('tr-wo-c', styles.trWoC).class} />
      </button>
      <Show when={open()}>
        <div class={sx('tr-wo-b', styles.trWoB).class}>
          <For each={props.w.entries}>
            {(e) => {
              const b = bestSet(e)
              return (
                <div class="tr-line">
                  <span class={sx('tr-line-t', styles.trLineT).class}>
                    {exName(e.id, props.d.customEx)}
                    <Show when={props.w.prs?.includes(String(e.id))}>
                      <Icon name="trophy" class={sx('tr-pr', styles.trPr).class} />
                    </Show>
                  </span>
                  <span class="tr-line-v">
                    {b ? `${fmtNum(b.w)} × ${b.r}` : '–'}{' '}
                    <span class="muted">
                      {`${e.sets.filter((s) => s.done && s.phase !== 'warmup' && !s.warmup).length} sets`}
                    </span>
                  </span>
                  <Show when={e.note}>
                    <span class={sx('tr-note', styles.trNote).class}>{e.note}</span>
                  </Show>
                </div>
              )
            }}
          </For>
          <Show when={props.w.note}>
            <p class={sx('tr-note', styles.trNote).class}>{props.w.note}</p>
          </Show>
        </div>
      </Show>
      <For each={mine()}>
        {(c) => (
          <div class="tr-comment">
            <Icon name="chat" />
            <span>{c.text}</span>
            <span class="tr-tile-s">{c.seen ? 'Seen' : 'Sent'}</span>
          </div>
        )}
      </For>
      <Show when={props.w._by}>
        <div class={sx('tr-by', styles.trBy).class}>{`Logged by ${props.w._by?.name}`}</div>
      </Show>
      <Show when={props.w._edit}>
        <div class={sx('tr-by', styles.trBy).class}>{`Corrected by ${props.w._edit?.name}`}</div>
      </Show>
      <Show when={props.onComment || props.onEdit}>
        <div class="tr-wo-a">
          <Show when={props.onComment}>
            <Button variant="plain" size="xs" icon="chat" onClick={() => props.onComment?.(props.w)}>
              Comment
            </Button>
          </Show>
          <Show when={props.onEdit}>
            <Button variant="plain" size="xs" icon="pencil" onClick={() => props.onEdit?.(props.w)}>
              Correct
            </Button>
          </Show>
        </div>
      </Show>
    </div>
  )
}
