/** @jsxImportSource @solidjs/web */
import { For, Show, createEffect, createMemo, createSignal, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import type { CueMoment } from '../../lib/domain-types.ts'
import {
  cueStyleOf,
  ownLines,
  linesFor,
  hasOwnLines,
  startOwnFrom,
  setOwnLines,
  LINE_MAX,
  LINES_MAX,
} from '../../lib/voice-styles.ts'
import { Button, Row, Section, TextField } from '../ui.solid.ts'
import { sayIt } from './voice-preview.ts'

/** A moment's lines: read and heard in a pack, written and heard when the style is your own. */
export function MomentLines(props: { moment: CueMoment }) {
  const S = useStore.select((s) => s.S)
  const update = useStore.getState().update
  const style = createMemo(() => cueStyleOf(S()))
  const own = () => style() === 'own'
  // Seeded once, as the React useState was: a derived signal would be recomputed (and the line being
  // typed trimmed, an empty one dropped) on every change of the profile.
  const [draft, setDraft] = createSignal<string[]>(untrack(() => (own() ? ownLines(S(), props.moment) : [])))
  const [replace, setReplace] = createSignal(false)
  const draftRows = createMemo(() => Array.from({ length: draft().length }, (_, i) => i))
  createEffect(own, (own) => {
    if (own) setDraft((d) => (d.length ? d : ownLines(useStore.getState().S, props.moment)))
  })

  const lines = createMemo(() => linesFor(S(), props.moment))
  const makeOwn = () => {
    if (hasOwnLines(S()) && !replace()) {
      setReplace(true)
      return
    }
    const pack = style()
    setDraft(linesFor({ cueStyle: pack }, props.moment))
    update((s) => {
      startOwnFrom(s, pack)
    })
    setReplace(false)
  }
  const commit = (next: string[]) => {
    setDraft(next)
    update((s) => {
      setOwnLines(s, props.moment, next)
    })
  }
  return (
    <Show
      when={own()}
      fallback={
        <Section
          title="Lines"
          footer={
            replace()
              ? 'This replaces the lines you wrote before. Tap again to go ahead.'
              : 'One is picked at random each time.'
          }
        >
          <For each={lines()}>
            {(l) => <Row icon="play" iconTint="var(--teal)" title={l} onClick={() => sayIt(l)} />}
          </For>
          <Show when={!lines().length}>
            <Row icon="chat" iconTint="var(--grey)" title="Nothing said here in this style." />
          </Show>
          <Row
            icon="pencil"
            iconTint="var(--acc)"
            title={replace() ? 'Replace my lines' : 'Edit these lines'}
            subtitle="They become your own lines, for every moment."
            onClick={makeOwn}
          />
        </Section>
      }
    >
      <Section title="Your lines" footer={`One is picked at random each time. Up to ${LINES_MAX} lines.`}>
        <For each={draftRows()}>
          {(i) => {
            const line = () => draft()[i] ?? ''
            return (
              <div class="lrow voice-line">
                <TextField
                  value={line()}
                  maxlength={LINE_MAX}
                  aria-label={`Line ${i + 1}`}
                  placeholder="Something your coach would say"
                  onInput={(e) => commit(draft().map((x, j) => (j === i ? e.currentTarget.value : x)))}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  icon="play"
                  aria-label="Hear it"
                  title="Hear it"
                  disabled={!line().trim()}
                  onClick={() => sayIt(line())}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  icon="trash"
                  aria-label={`Remove line ${i + 1}`}
                  title="Remove"
                  onClick={() => commit(draft().filter((_, j) => j !== i))}
                />
              </div>
            )
          }}
        </For>
        <Show when={draft().length < LINES_MAX}>
          <Row icon="plus" iconTint="var(--acc)" title="Add a line" onClick={() => setDraft([...draft(), ''])} />
        </Show>
      </Section>
    </Show>
  )
}
