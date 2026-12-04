/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, For, Repeat, Show, untrack } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { libraryOf, libraryOn } from '../lib/shared-library.ts'
import { browseTypes } from '../lib/shared-items.ts'
import { nav, pathBefore, historyIndex } from '../lib/nav.ts'
import { revealChip } from '../lib/reveal-chip.ts'
import { Button, SearchField, Segmented } from '../components/ui.solid.ts'
import Icon from '../components/Icon.solid.tsx'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { sx } from '../solid/sx.ts'
import { styles as x } from './Community.styles.ts'
import { createBrowse } from './community/create-browse.solid.ts'
import { metaOf, serverName } from './community/community-model.ts'
import Card from './community/Card.solid.tsx'
import ItemSheet from './community/ItemSheet.solid.tsx'
import ShareSheet from './community/ShareSheet.solid.tsx'
import AvatarShareRow from './community/AvatarShareRow.solid.tsx'

export default function Community() {
  const lib = useStore.select((s) => libraryOf(s.config))
  const account = useStore.select((s) => (libraryOn(s.config, s.user) ? (s.user?.id ?? null) : null))
  const signedIn = useStore.select((s) => !!s.user && !s.user.guest)
  const tabs = createMemo(() => browseTypes(lib()))
  const b = createBrowse(account, () => tabs()[0]?.id || 'exercise')
  const meta = createMemo(() => metaOf(b.type()))
  const back = untrack(() => (historyIndex() > 0 ? pathBefore() || '/library' : null))
  const server = serverName()
  let tabsEl: HTMLDivElement | undefined
  createEffect(b.type, () => {
    const chip = tabsEl?.querySelector('.chip.on')
    if (chip) revealChip(tabsEl, chip)
  })

  const share = () => {
    const type = b.type()
    openSolidSheet((close) => <ShareSheet type={type} close={close} onShared={b.shared} />)
  }

  return (
    <div {...sx(null, x.page)}>
      <Show
        when={account()}
        fallback={
          <>
            <div class="hdr">
              <div>
                <h1>Community</h1>
              </div>
            </div>
            <div {...sx('empty', x.empty)}>
              <div class="ico">
                <Icon name="globe" />
              </div>
              <p {...sx(null, x.emptyText)}>
                {signedIn()
                  ? 'This server has no community library.'
                  : 'Sharing works once you are connected to a server.'}
              </p>
              <Button size="sm" variant="tinted" onClick={() => nav('/settings')}>
                Settings
              </Button>
            </div>
          </>
        }
      >
        <div {...sx('hdr', x.hdr)}>
          <Show when={back}>
            <button type="button" {...sx('iconbtn', x.back)} data-back={back} onClick={() => nav(-1)} aria-label="Back">
              <Icon name="chevronLeft" />
            </button>
          </Show>
          <div class="grow">
            <h1>Community</h1>
            <div {...sx('sub', x.sub)}>{`Shared by people on ${server}. Take a copy, it is yours.`}</div>
          </div>
          <Button size="sm" variant="tinted" icon="plus" onClick={share}>
            Share yours
          </Button>
        </div>
        <AvatarShareRow lib={lib()} />
        <div {...sx('chips', x.tabs)} role="tablist" aria-label="Kinds" ref={(el) => (tabsEl = el)}>
          <For each={tabs()}>
            {(tab) => (
              <button
                type="button"
                role="tab"
                aria-selected={b.type() === tab.id ? 'true' : 'false'}
                class={['chip nocap ichip', { on: b.type() === tab.id }]}
                onClick={() => b.setType(tab.id)}
              >
                <Icon name={tab.icon} {...sx(null, x.tabIcon)} />
                {tab.label}
              </button>
            )}
          </For>
        </div>
        <div {...sx(null, x.tools)}>
          <SearchField
            value={b.q()}
            onInput={(e) => b.setQ(e.currentTarget.value)}
            onClear={() => b.setQ('')}
            placeholder={`Search ${(meta()?.label || '').toLowerCase()}`}
            aria-label="Search"
          />
          <div {...sx(null, x.sortRow)}>
            <Segmented
              {...sx(null, x.sort)}
              value={b.sort()}
              onChange={b.setSort}
              options={[
                { value: 'new', label: 'New' },
                { value: 'popular', label: 'Popular' },
              ]}
            />
            <button
              type="button"
              {...sx(['chip nocap', b.mine() && 'on'], x.sortChip)}
              aria-pressed={b.mine() ? 'true' : 'false'}
              onClick={() => b.setMine((v) => !v)}
            >
              Yours
            </button>
          </div>
        </div>
        <Show when={b.error()}>
          <p class="intg-problem" role="alert">
            {b.error()}
          </p>
        </Show>
        <div {...sx(null, x.list)} aria-busy={b.loading() ? 'true' : 'false'}>
          <For each={b.items()}>
            {(item) => (
              <Card
                item={item}
                onOpen={() =>
                  openSolidSheet((close) => <ItemSheet first={item} close={close} onChanged={() => b.load()} />)
                }
                onChanged={() => b.load()}
              />
            )}
          </For>
        </div>
        <Show when={b.loading() && !b.items().length}>
          <div {...sx(null, x.skel)} aria-hidden="true">
            <Repeat count={3}>{() => <span {...sx(null, x.skelRow)} />}</Repeat>
          </div>
        </Show>
        <Show when={!b.loading() && !b.items().length && !b.error()}>
          <div {...sx('empty', x.empty)}>
            <div class="ico" style={{ color: meta()?.tint }}>
              <Icon name={meta()?.icon || 'globe'} />
            </div>
            <p {...sx(null, x.emptyText)}>
              {b.q()
                ? 'Nothing matches that. Try fewer words.'
                : b.mine()
                  ? 'You have not shared any of these yet.'
                  : 'Nothing here yet. Be the first to share something.'}
            </p>
            <Show when={!b.q()}>
              <Button size="sm" variant="tinted" icon="plus" onClick={share}>
                Share yours
              </Button>
            </Show>
          </div>
        </Show>
        <Show when={b.next()}>
          <div {...sx(null, x.spacer)} />
          <Button onClick={() => b.load(true)} disabled={b.loading()}>
            Show more
          </Button>
        </Show>
        <p {...sx('small dim', x.foot)}>Spotted something that does not belong here? Open it and tap Report.</p>
      </Show>
    </div>
  )
}
