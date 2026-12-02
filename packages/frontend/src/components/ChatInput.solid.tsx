/** @jsxImportSource @solidjs/web */
// The Coach's message box, in Solid (migration-plan.md, D6; was ChatInput.tsx): it grows with what is
// typed, up to about 40% of what the keyboard leaves of the screen, and scrolls inside after that. A
// toggle opens it into a tall editor for a long message and back. The heights are chat-input-core.ts.
import { createEffect, createSignal, onSettled, Show, untrack } from 'solid-js'
import { visibleBottom } from '../lib/keyboard-viewport.ts'
import { sx } from '../solid/sx.ts'
import { composerHeight, MIN_HEIGHT, TOGGLE_FROM } from './chat-input-core.ts'
import { styles } from './ChatInput.styles.ts'
import Icon from './Icon.solid.tsx'

export default function ChatInput(props: {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  placeholder?: string
  disabled?: boolean
  maxLength?: number
  expanded: boolean
  setExpanded: (expanded: boolean) => void
}) {
  let el: HTMLTextAreaElement | undefined
  const [tall, setTall] = createSignal(false) // whether the text needs more than a few lines
  // The keyboard coming up or going down changes the room: measured again then.
  const [room, setRoom] = createSignal(0)
  onSettled(() => {
    const again = () => setRoom((r) => r + 1)
    const vv = window.visualViewport
    vv?.addEventListener?.('resize', again)
    return () => vv?.removeEventListener?.('resize', again)
  })
  createEffect(
    () => `${props.expanded} ${room()} ${props.value}`,
    () => {
      if (!el) return
      // Measured from its natural height: shrink first, so deleting text shrinks the box too.
      el.style.height = 'auto'
      const need = el.scrollHeight
      const expanded = untrack(() => props.expanded)
      const h = composerHeight({ scrollHeight: need, visible: visibleBottom(), expanded })
      el.style.height = h + 'px'
      // The chat leaves room for what the box grew by, so the last message is never under it.
      el.closest<HTMLElement>('.chat')?.style.setProperty('--composer-extra', Math.max(0, h - MIN_HEIGHT) + 'px')
      setTall(need > TOGGLE_FROM)
    },
  )
  return (
    <>
      <Show when={tall() || props.expanded}>
        <button
          type="button"
          {...sx('composer-grow', styles.grow)}
          onClick={() => props.setExpanded(!props.expanded)}
          aria-label={props.expanded ? 'Make the box smaller' : 'Make the box bigger'}
          aria-pressed={props.expanded ? 'true' : 'false'}
        >
          <Icon name={props.expanded ? 'minimize' : 'expand'} />
        </button>
      </Show>
      <textarea
        {...sx(null, styles.box, props.expanded && styles.boxTall)}
        ref={(n) => (el = n)}
        rows={1}
        value={props.value}
        maxlength={props.maxLength}
        placeholder={props.placeholder}
        disabled={props.disabled}
        onInput={(e) => props.onChange(e.currentTarget.value)}
        // Enter sends; Shift+Enter makes a new line. In the tall editor Enter is a new line too:
        // that is what it is opened for.
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !props.expanded) {
            e.preventDefault()
            props.onSend()
          }
        }}
      />
    </>
  )
}
