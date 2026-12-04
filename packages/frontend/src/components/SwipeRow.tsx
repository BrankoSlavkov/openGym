/** @jsxImportSource @solidjs/web */
// A row you can swipe (v1.3.11), in Solid: first for the routine editor (migration-plan.md D8), the only row
// since E3b. The gesture is primitives/create-swipe-row.ts over lib/swipe-row-core.ts, which
// keeps one row open at a time. Toward the start of the line deletes, toward the end copies; a row
// without `onCopy` is delete-only, with no copy pane at all. The panes are zero wide while the row
// is shut, and a pane that is not showing is inert, hidden from screen readers and out of the tab
// order: a set row already has four to six tab stops, and the set-number menu is the keyboard's
// and the screen reader's way to the same two actions. `deleteName`/`copyName` are what a screen reader calls the two
// buttons ("Remove Barbell Curl"); `class`, `style` and data attributes land on the outer element,
// which is what a list's reorder measures and moves. `data-swipe-ignore` keeps the Cards layout's
// own swipe off it.
import { createEffect, omit, Show, untrack, type Element as SolidElement } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { createSwipeRow } from '../primitives/create-swipe-row.ts'
import Icon from './Icon.solid.tsx'

type SwipeRowProps = Omit<ComponentProps<'div'>, 'children' | 'class'> & {
  class?: string
  children?: SolidElement
  canDelete?: boolean
  onDelete?: () => void
  onCopy?: () => void
  onBlocked?: () => void
  onStart?: () => void
  canSwipe?: () => boolean
  closeKey?: unknown
  flash?: unknown
  peek?: unknown
  deleteLabel?: SolidElement
  copyLabel?: SolidElement
  deleteName?: string
  copyName?: string
  deleteIcon?: string
  copyIcon?: string
}

export default function SwipeRow(props: SwipeRowProps) {
  const rest = omit(
    props,
    'children',
    'canDelete',
    'onDelete',
    'onCopy',
    'onBlocked',
    'onStart',
    'canSwipe',
    'closeKey',
    'flash',
    'peek',
    'deleteLabel',
    'copyLabel',
    'deleteName',
    'copyName',
    'deleteIcon',
    'copyIcon',
    'class',
  )
  const canCopy = () => typeof props.onCopy === 'function'
  let outer: HTMLDivElement | null = null
  const sw = createSwipeRow(() => ({
    canDelete: props.canDelete ?? true,
    canCopy: canCopy(),
    canSwipe: props.canSwipe,
    onCommit: (kind: 'delete' | 'copy') => (kind === 'delete' ? props.onDelete?.() : props.onCopy?.()),
    onBlocked: props.onBlocked,
    onStart: props.onStart,
    closeKey: props.closeKey,
  }))
  // A peek asked for by the owner (the first-use hint), once per new value.
  createEffect(
    () => props.peek,
    (peek) => {
      // The peek reads the row's options (what it may delete): once, not as a dependency.
      if (peek) untrack(() => sw.peek())
    },
  )
  // A copy or an undo lands with a short accent flash on the row it brought (`flash` changes).
  createEffect(
    () => props.flash,
    (flash) => {
      const el = outer
      if (!flash || !el) return undefined
      el.classList.remove('flash')
      void el.offsetWidth
      el.classList.add('flash')
      const tm = setTimeout(() => el.classList.remove('flash'), 600)
      return () => clearTimeout(tm)
    },
  )
  const shut = (side: 'delete' | 'copy') => sw.openSide() !== side
  return (
    <div
      {...rest}
      ref={(el) => {
        outer = el
        sw.outerRef(el)
      }}
      class={'swrow' + (props.class ? ' ' + props.class : '')}
      data-swipe-ignore=""
      onPointerDown={sw.handlers.onPointerDown}
      onPointerMove={sw.handlers.onPointerMove}
      onPointerUp={sw.handlers.onPointerUp}
      onPointerCancel={sw.handlers.onPointerCancel}
    >
      <Show when={canCopy()}>
        <div
          ref={sw.cpRef}
          class="swpane cp"
          aria-hidden={shut('copy') ? 'true' : undefined}
          inert={shut('copy') || undefined}
        >
          <button
            type="button"
            tabindex={shut('copy') ? -1 : 0}
            aria-label={props.copyName || undefined}
            onClick={sw.pressCopy}
          >
            <span class="lab">
              <Icon name={props.copyIcon ?? 'copy'} />
              <b>{props.copyLabel ?? 'Copy set'}</b>
            </span>
          </button>
        </div>
      </Show>
      <div
        ref={sw.delRef}
        class={'swpane del' + ((props.canDelete ?? true) ? '' : ' dis')}
        aria-hidden={shut('delete') ? 'true' : undefined}
        inert={shut('delete') || undefined}
      >
        <button
          type="button"
          tabindex={shut('delete') ? -1 : 0}
          aria-label={props.deleteName || undefined}
          onClick={sw.pressDelete}
        >
          <span class="lab">
            <Icon name={props.deleteIcon ?? 'trash'} />
            <b>{props.deleteLabel ?? 'Delete'}</b>
          </span>
        </button>
      </div>
      <div ref={sw.frontRef} class="swfront">
        {props.children}
      </div>
    </div>
  )
}
