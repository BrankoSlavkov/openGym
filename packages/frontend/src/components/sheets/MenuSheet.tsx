/** @jsxImportSource @solidjs/web */
/* ============================ menu sheet (Solid) ============================ */
// A list of actions, one per row, closing on tap; the Solid side of MenuSheet.tsx for Solid callers
// (migration-plan.md, A2). Where the workout screen parks everything that is not a set you are about
// to log. `sections` split a longer menu into groups; a section `{ more, label }` folds the rarely
// used part into one "More" row that opens in place (menu-model.ts). `on` draws a check for a
// toggle, `accent` tints the row a menu leads with. A title is shown as written; an exercise name
// passes exerciseNameClass as titleClass.
import { createEffect, createMemo, createSignal, For, Show, type Element as SolidElement } from 'solid-js'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { tappable } from '../../solid/tappable.ts'
import { styles } from '../../sheets.styles.ts'
import Icon from '../Icon.solid.tsx'
import { menuGroups, type MenuEntryOf, type MenuItemOf, type MenuSectionOf } from './menu-model.ts'

export type MenuItem = MenuItemOf<SolidElement>
export type MenuSection = MenuSectionOf<SolidElement>
export interface MenuOptions {
  title?: SolidElement
  titleClass?: string
  subtitle?: SolidElement
  items?: MenuEntryOf<SolidElement>[]
  sections?: MenuSection[]
}

function MenuRow(props: { item: MenuItem; close: () => void; ref?: (el: HTMLDivElement) => void }) {
  const it = props.item
  const act = it.disabled
    ? null
    : it.fold
      ? (it.onClick ?? null)
      : () => {
          props.close()
          it.onClick?.()
        }
  return (
    <div
      ref={props.ref}
      class={[
        'item menu-item',
        { danger: !!it.danger, disabled: !!it.disabled, accent: !!it.accent, 'menu-more': !!it.fold },
      ]}
      aria-disabled={it.disabled ? 'true' : undefined}
      aria-expanded={it.fold ? 'false' : undefined}
      {...tappable(act)}
    >
      <Show
        when={it.lead}
        fallback={
          <Show when={it.icon}>
            {(name) => (
              <span class="lrow-i">
                <Icon name={name()} />
              </span>
            )}
          </Show>
        }
      >
        {(lead) => (
          <span class="lrow-i" aria-hidden="true">
            {lead()}
          </span>
        )}
      </Show>
      <div class="grow">
        <div class="tt">{it.label}</div>
        <Show when={it.sub}>{(sub) => <div class="ss">{sub()}</div>}</Show>
      </div>
      <Show when={it.on != null}>
        <span class={['menu-on', { 'is-on': !!it.on }]}>
          <Icon name="check" />
        </span>
      </Show>
      <Show when={it.chevron}>
        <Icon name="chevronRight" class="menu-chev" />
      </Show>
      <Show when={it.fold}>
        <Icon name="chevronDown" class="menu-chev" />
      </Show>
    </div>
  )
}

function MenuSheet(props: MenuOptions & { close: () => void }) {
  const [open, setOpen] = createSignal(false)
  let firstMore: HTMLDivElement | undefined
  const groups = createMemo(() => menuGroups(props.sections, props.items, open(), () => setOpen(true)))
  // The fold opened: the focus goes to the first of its rows.
  createEffect(open, (on) => {
    if (on) firstMore?.focus()
  })
  return (
    <>
      <Show when={props.title}>
        {(t) => (
          <h3 class={props.titleClass || undefined} style={{ 'margin-bottom': props.subtitle ? '2px' : '10px' }}>
            {t()}
          </h3>
        )}
      </Show>
      <Show when={props.subtitle}>
        {(sub) => (
          <div class="muted small" style={{ 'margin-bottom': '10px' }}>
            {sub()}
          </div>
        )}
      </Show>
      <For each={groups()}>
        {(g) => (
          <div class={['menu-group', { grouped: !!props.sections }]}>
            <Show when={g.title}>{(t) => <div {...sx('menu-sec', styles.menuSec)}>{t()}</div>}</Show>
            <div class="list menu-list">
              <For each={g.items}>
                {(it, i) => (
                  <MenuRow
                    item={it}
                    close={props.close}
                    ref={(el) => {
                      if (g.first && i() === 0) firstMore = el
                    }}
                  />
                )}
              </For>
            </div>
          </div>
        )}
      </For>
    </>
  )
}

export function menuSheet(opts: MenuOptions) {
  return openSolidSheet((close) => <MenuSheet {...opts} close={close} />)
}
