/** @jsxImportSource @solidjs/web */
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { componentStyles } from '../Trainer.styles.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Trainer.styles.ts'
import { createSignal, createMemo, For, Show, type Setter } from 'solid-js'
import { type TrainerMemberRow, type TrainerMembersList, type TrainerOverview } from '../../components/trainer-types.ts'
import { todayISO } from '../../lib/format.ts'
import { sortMembers } from '../../lib/trainer-core.ts'
import { Button, SearchField, openSelectSheet } from '../../components/ui.solid.ts'
import Icon from '../../components/Icon.solid.tsx'
import { InviteSheet } from '../../components/trainer-sheets/InviteSheet.solid.tsx'
import { AssignSheet } from '../../components/trainer-sheets/AssignSheet.solid.tsx'
import { MemberRow } from './MemberRow.solid.tsx'
import { Requests } from './Requests.solid.tsx'
import type { Openable } from './model.ts'

const SORTS = [
  { value: 'attention', label: 'Needs you first' },
  { value: 'last', label: 'Last workout' },
  { value: 'streak', label: 'Streak' },
  { value: 'name', label: 'Name' },
]

export function MemberList(props: {
  list: TrainerMembersList | null
  overview: TrainerOverview | null
  reload: () => void
  selected: string[]
  setSelected: Setter<string[]>
  openMember: (m: Openable) => void
  currentId: string | undefined
  loading: boolean
}) {
  const [query, setQuery] = createSignal('')
  const [sort, setSort] = createSignal('attention')
  const [filter, setFilter] = createSignal('all')
  const [selecting, setSelecting] = createSignal(false)
  const today = createMemo(() => props.list?.today || todayISO())
  const shown = createMemo(() => sortMembers(props.list?.members || [], sort(), query(), filter()))
  const pick = (m: TrainerMemberRow, enter?: boolean) => {
    if (enter && !selecting()) setSelecting(true)
    props.setSelected((s) => (s.includes(m.member.id) ? s.filter((x) => x !== m.member.id) : [...s, m.member.id]))
  }
  const stop = () => {
    setSelecting(false)
    props.setSelected([])
  }
  const chosen = createMemo(() => (props.list?.members || []).filter((m) => props.selected.includes(m.member.id)))
  const assign = () => {
    const members = chosen()
    openSolidSheet((close) => (
      <AssignSheet
        members={members}
        close={close}
        done={() => {
          stop()
          props.reload()
        }}
      />
    ))
  }
  const invite = () => {
    const overview = props.overview
    openSolidSheet((close) => <InviteSheet overview={overview} close={close} />)
  }
  const n = createMemo(() => props.list?.members?.length || 0)
  const mixed = createMemo(() => new Set((props.list?.members || []).map((m) => m.gym?.id || '')).size > 1)
  return (
    <div class="tr-list">
      <div class="hdr">
        <div>
          <h1>Trainer</h1>
          <div class="sub">{n() ? `${n()} people trust you with their training` : 'Nobody connected yet'}</div>
        </div>
        <div class="hdr-actions">
          <Show when={n() > 0}>
            <Button size="sm" variant="plain" onClick={() => (selecting() ? stop() : setSelecting(true))}>
              {selecting() ? 'Done' : 'Select'}
            </Button>
          </Show>
          <button class="iconbtn" onClick={invite} aria-label="Connect a member">
            <Icon name="qr" />
          </button>
        </div>
      </div>
      <Requests overview={props.overview} reload={props.reload} />
      <Show when={n() > 0}>
        <>
          <SearchField
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
            onClear={() => setQuery('')}
            placeholder="Search members"
            aria-label="Search members"
          />
          <div class={sx('tr-controls', componentStyles.trControls).class}>
            <div class="tr-chips" role="group" aria-label="Filter">
              <For
                each={[
                  { value: 'all', label: 'All' },
                  { value: 'attention', label: 'Needs you' },
                  { value: 'pr', label: 'PRs' },
                  { value: 'inactive', label: 'Quiet' },
                ]}
              >
                {(o) => (
                  <button
                    class={'chip nocap' + (filter() === o.value ? ' on' : '')}
                    aria-pressed={filter() === o.value ? 'true' : 'false'}
                    onClick={() => setFilter(o.value)}
                  >
                    {o.label}
                  </button>
                )}
              </For>
            </div>
            <button
              class="iconbtn tr-sort"
              aria-label={`Sort: ${SORTS.find((o) => o.value === sort())?.label}`}
              aria-haspopup="dialog"
              onClick={() => openSelectSheet({ title: 'Sort', value: sort(), options: SORTS, onChange: setSort })}
            >
              <Icon name="chevronsUpDown" />
            </button>
          </div>
        </>
      </Show>
      <Show when={props.loading && !props.list}>
        <p class="muted small tr-pad">Loading…</p>
      </Show>
      <Show when={props.list && !n()}>
        <div class={sx('tr-hello', componentStyles.trHello).class}>
          <Icon name="qr" />
          <p>Make a code, they scan it, they choose what you see. That is the whole handshake.</p>
          <Button variant="primary" onClick={invite}>
            Connect a member
          </Button>
        </div>
      </Show>
      <Show when={n() > 0 && !shown().length}>
        <p class="tr-empty">Nobody here with that. Try another filter.</p>
      </Show>
      <div class={sx('tr-rows', styles.trRows).class}>
        <For each={shown()}>
          {(m) => (
            <MemberRow
              m={m}
              today={today()}
              selecting={selecting()}
              picked={props.selected.includes(m.member.id)}
              showGym={mixed()}
              onPick={pick}
              onOpen={props.openMember}
              current={props.currentId === m.member.id}
            />
          )}
        </For>
      </div>
      <Show when={selecting()}>
        <div class="tr-bulk" role="toolbar" aria-label="Selected members">
          <span>{`${chosen().length} selected`}</span>
          <Button variant="primary" size="sm" icon="dumbbell" disabled={!chosen().length} onClick={assign}>
            Assign a routine
          </Button>
        </div>
      </Show>
    </div>
  )
}
