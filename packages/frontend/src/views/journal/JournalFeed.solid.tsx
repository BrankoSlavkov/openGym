/** @jsxImportSource @solidjs/web */
import { createMemo, For, Match, Show, Switch } from 'solid-js'
import Button from '../../components/Button.solid.tsx'
import EmptyState from '../../components/EmptyState.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import type { JournalNote } from '../../lib/journal.ts'
import { sx } from '../../solid/sx.ts'
import { tappable } from '../../solid/tappable.ts'
import { styles } from '../Journal.styles.ts'
import type { createJournal } from './create-journal.solid.ts'
import { monthLabel, noteHead, noteHeadClass, noteIcon, noteSub } from './note-labels.ts'
import { noteSheet } from './JournalNoteSheet.solid.tsx'

export default function JournalFeed(props: { journal: ReturnType<typeof createJournal> }) {
  // Dated notes by month, then the ones that are true every time.
  const groups = createMemo(() => {
    const groups: { key: string; items: JournalNote[] }[] = []
    for (const n of props.journal.shown()) {
      const key = n.d ? n.d.slice(0, 7) : 'always'
      let g = groups.at(-1)
      if (!g || g.key !== key) {
        g = { key, items: [] }
        groups.push(g)
      }
      g.items.push(n)
    }
    return groups
  })
  return (
    <Switch
      fallback={
        <For each={groups()} keyed={(g) => g.key}>
          {(g) => {
            const title = () => (g().key === 'always' ? 'Kept on the exercise' : monthLabel(g().key))
            return (
              <section class="jn-group" aria-label={title()}>
                <h4 class="sec">{title()}</h4>
                <div class="list">
                  <For each={g().items} keyed={(n) => n.key}>
                    {(n) => (
                      <div class={'item jn-row jn-' + n().kind} {...tappable(() => noteSheet(n()))}>
                        <span class="lrow-i jn-i" aria-hidden="true">
                          <Icon name={noteIcon(n())} />
                        </span>
                        <div class="grow">
                          <div class="tt">
                            <span class={(props.journal.names(), noteHeadClass(n()))}>
                              {(props.journal.names(), noteHead(n()))}
                            </span>
                          </div>
                          <div {...sx('jn-text', styles.jnText)}>{n().text}</div>
                          <Show when={noteSub(n())}>{(sub) => <div class="ss">{sub()}</div>}</Show>
                        </div>
                        <Show when={n().media}>
                          <Icon name="image" class={sx('jn-media', styles.jnMedia).class} aria-label="With photos" />
                        </Show>
                      </div>
                    )}
                  </For>
                </div>
              </section>
            )
          }}
        </For>
      }
    >
      <Match when={!props.journal.all().length}>
        <EmptyState
          icon="note"
          text="Nothing written down yet. A note on a set, a workout or a check-in lands here, all in one place."
        />
      </Match>
      <Match when={!props.journal.shown().length}>
        <div class="empty small jn-none">
          No note matches. Loosen a filter or two.
          <div style={{ height: '10px' }} />
          <Button size="sm" variant="tinted" onClick={props.journal.allNotes}>
            Show all notes
          </Button>
        </div>
      </Match>
    </Switch>
  )
}
