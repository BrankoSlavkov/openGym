/** @jsxImportSource @solidjs/web */
import { createEffect, createSignal, createMemo, untrack, Show, For } from 'solid-js'
import { openSolidSheet } from '../shell/solid-sheet.ts'
// Admin → Community (library design 6.2): what was reported, what waits for a look (SHARE_REVIEW),
// and everything shared. Approve, hide, restore, remove, and pause sharing for a person, each with
// a short reason that lands in the activity log. English only, like the rest of the admin page.
import type {
  AdminListShared200,
  AdminModerateSharedBodyAction,
  SharedItem,
  SharedItemOwner,
} from '../generated/models/index.ts'

import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { libraryOf, sharedDay } from '../lib/shared-library.ts'
import { listAdminShared, moderateShared, banSharing } from '../data/community.solid.ts'
import { readFresh } from '../data/session.solid.ts'
import { TYPE } from '../lib/shared-items.ts'
import ReasonSheet from './admin/ReasonSheet.solid.tsx'
import { sx } from '../solid/sx.ts'
import { styles as adm, pill } from './Admin.styles.ts'

const REASON: Readonly<Record<string, string>> = {
  spam: 'spam',
  offensive: 'rude or not okay',
  'not-theirs': 'not theirs',
  licensed: 'licensed material',
  personal: 'personal data',
  other: 'other',
}
const VERB: Record<AdminModerateSharedBodyAction, string> = {
  approve: 'Approve',
  hide: 'Hide',
  restore: 'Restore',
  remove: 'Remove for good',
}

const tabs = [
  ['reported', 'Reported'],
  ['pending', 'Waiting'],
  ['all', 'All'],
] as const
type Tab = (typeof tabs)[number][0]

type AdminItem = SharedItem & { id: string; owner: SharedItemOwner; type: string }
const isAdminItem = (item: SharedItem): item is AdminItem => !!item.id && !!item.owner && !!item.type

export default function AdminCommunity(props: { tick: number }) {
  const config = useStore.select((s) => s.config)
  const toast = useUI.getState().toast

  const [tab, setTab] = createSignal<Tab>('reported')
  const [d, setD] = createSignal<AdminListShared200 | null>(null)
  const on = createMemo(() => !!libraryOf(config()))
  const load = () => {
    const selected = untrack(tab)
    return readFresh(
      listAdminShared,
      selected === 'reported' ? { reported: '1' } : selected === 'pending' ? { status: 'pending' } : {},
    )
      .then(setD)
      .catch((e) => toast(e.message))
  }
  const revision = createMemo(() => (on() ? props.tick + ':' + tab() : null))
  createEffect(revision, (key) => {
    if (key !== null) void load()
  })
  const act = (item: AdminItem, action: AdminModerateSharedBodyAction) =>
    openSolidSheet((close: () => void) => (
      <ReasonSheet
        title={`${VERB[action]} “${item.title}”?`}
        lead={
          action === 'remove'
            ? 'Final. The files leave the shared folder and the folders of the ' +
              item.importers +
              ' people who took a copy, and can never be shared again. Text copies (a routine, a tip) stay with them.'
            : action === 'hide'
              ? 'Nobody new can see or take it. Copies people took stay theirs. You can restore it later.'
              : 'Everyone on the server can see and take it again.'
        }
        danger={action === 'remove' || action === 'hide'}
        confirm={VERB[action]}
        onDone={(reason) =>
          moderateShared(item.id, { action, reason })
            .then((r) => {
              toast(action === 'remove' ? `Removed, ${r.copiesRemoved || 0} copies too` : 'Done')
              close()
              void load()
            })
            .catch((e) => toast(e.message))
        }
        close={close}
      />
    ))
  const ban = (item: AdminItem) =>
    openSolidSheet((close: () => void) => (
      <ReasonSheet
        title={
          (item.owner.banned ? 'Let ' : 'Pause sharing for ') +
          item.owner.name +
          (item.owner.banned ? ' share again?' : '?')
        }
        lead={
          item.owner.banned
            ? 'What the pause hid comes back. What you hid for another reason stays hidden.'
            : 'They cannot share or edit anything, and what they shared steps out of sight until you let them again.'
        }
        danger={!item.owner.banned}
        confirm={item.owner.banned ? 'Let them share' : 'Pause sharing'}
        optional={item.owner.banned}
        onDone={(reason) =>
          banSharing(item.owner.id!, { banned: !item.owner.banned, reason })
            .then((r) => {
              toast(`${r.items} item(s) changed`)
              close()
              void load()
            })
            .catch((e) => toast(e.message))
        }
        close={close}
      />
    ))
  const counts = createMemo(() => d()?.counts || {})
  const items = createMemo(() => (d()?.items || []).filter(isAdminItem))
  return (
    <Show when={on()}>
      <div class="card">
        <div class="row between">
          <h2 style={{ margin: '0' }}>Community</h2>
          <Show when={(counts().reported ?? 0) > 0}>
            <span {...sx('adm-pill', ...pill('bad'))}>{counts().reported} reported</span>
          </Show>
        </div>
        <div {...sx(null, adm.lead)}>
          What people chose to share with everyone here. Three reports from different people, or one about licensed
          material, take an item out of sight until you decide.
          {d()?.review ? ' SHARE_REVIEW is on: new items wait for your approval.' : ''}
        </div>
        <div class="row" style={{ gap: '6px', margin: '4px 0 8px', 'flex-wrap': 'wrap' }}>
          <For each={tabs}>
            {([k, l]) => (
              <button
                class={'chip nocap' + (tab() === k ? ' on' : '')}
                aria-pressed={tab() === k ? 'true' : 'false'}
                onClick={() => setTab(k)}
              >
                {l}
                {k === 'pending' && counts().pending ? ' (' + counts().pending + ')' : ''}
              </button>
            )}
          </For>
        </div>
        <Show when={d() && !items().length}>
          <div {...sx(null, adm.empty)}>
            {tab() === 'reported'
              ? 'No reports. Quiet in here.'
              : tab() === 'pending'
                ? 'Nothing waiting.'
                : 'Nobody shared anything yet.'}
          </div>
        </Show>
        <For each={items()} keyed={(it) => it.id}>
          {(it) => (
            <div
              style={{
                padding: '10px 0',
                'border-bottom': 'var(--hair) solid var(--sep)',
                opacity: it().status === 'removed' || it().status === 'withdrawn' ? '0.55' : '1',
              }}
            >
              <div class="row between" style={{ gap: '8px' }}>
                <div class="small" style={{ 'font-weight': '600', 'min-width': '0', 'overflow-wrap': 'anywhere' }}>
                  {it().title}
                </div>
                <span
                  {...sx(
                    'adm-pill',
                    ...pill(
                      it().status === 'live'
                        ? 'acc'
                        : it().status === 'pending' || it().status === 'hidden'
                          ? 'bad'
                          : null,
                    ),
                  )}
                >
                  {it().status}
                </span>
              </div>
              <div class="dim" style={{ 'font-size': 'var(--fs-caption2)' }}>
                {(TYPE[it().type]?.one || it().type).toLowerCase()} by {it().owner.name || 'a deleted profile'}
                {it().owner.banned ? ' (paused)' : ''}, {sharedDay(it().createdAt)}, {it().importers} took a copy
                {it().mod ? `, last: ${it().mod!.action} by ${it().mod!.by || 'auto'} (${it().mod!.reason || ''})` : ''}
              </div>
              <Show when={it().desc}>
                <div class="small" style={{ margin: '4px 0', 'white-space': 'pre-line' }}>
                  {it().desc}
                </div>
              </Show>
              <Show when={!!it().reports?.length}>
                <ul class="small" style={{ margin: '4px 0', 'padding-inline-start': '18px' }}>
                  <For each={it().reports}>
                    {(r) => (
                      <li>
                        <b>{REASON[r.reason] || r.reason}</b> from {r.by || 'a deleted profile'}, {sharedDay(r.at)}
                        {r.note ? ': ' + r.note : ''}
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
              <Show when={it().status !== 'removed'}>
                <div class="row" style={{ gap: '6px', 'flex-wrap': 'wrap', 'margin-top': '4px' }}>
                  <Show when={it().status === 'pending'}>
                    <button class="btn xs" onClick={() => act(it(), 'approve')}>
                      Approve
                    </button>
                  </Show>
                  <Show when={it().status === 'live'}>
                    <button class="btn xs" onClick={() => act(it(), 'hide')}>
                      Hide
                    </button>
                  </Show>
                  <Show when={it().status === 'hidden'}>
                    <button class="btn xs" onClick={() => act(it(), 'restore')}>
                      Restore
                    </button>
                  </Show>
                  <button class="btn xs" style={{ color: 'var(--red)' }} onClick={() => act(it(), 'remove')}>
                    Remove
                  </button>
                  <Show when={it().owner.id}>
                    <button class="btn xs" onClick={() => ban(it())}>
                      {it().owner.banned ? 'Let them share' : 'Pause their sharing'}
                    </button>
                  </Show>
                </div>
              </Show>
            </div>
          )}
        </For>
      </div>
    </Show>
  )
}
