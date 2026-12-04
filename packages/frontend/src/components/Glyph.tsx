// An app icon or system emoji, depending on the Icons setting. Both are in the page. The
// compiled selectors use data-icons on <html> to switch them without redrawing.
//
// `icon` may be null where the emoji is extra: with openGym icons it is then just left out.
// Decorative either way: what it means is in the text beside it, or in `label`.
import { Show, type Element as JSXElement } from 'solid-js'
import { splitEmoji } from '../lib/split-emoji.ts'
import { sx } from '../solid/sx.ts'
import { iconStyles } from './Icon.styles.ts'
import Icon from './Icon.tsx'

export { splitEmoji }

export default function Glyph(props: { icon?: string | null; emoji?: JSXElement; label?: string; class?: string }) {
  return (
    <span
      {...sx(['glyph', props.class], iconStyles.glyph)}
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : 'true'}
    >
      <Show when={props.icon}>{(name) => <Icon name={name()} />}</Show>
      <Show when={props.emoji}>{(e) => <span class="glyph-e">{e()}</span>}</Show>
    </span>
  )
}

/** A line with an emoji in it: the words, and the emoji only when emoji are chosen. */
export function EmojiText(props: { text: string; icon?: string | null }) {
  const parts = () => splitEmoji(props.text)
  return (
    <Show when={parts().emoji} fallback={parts().text}>
      {(emoji) => (
        <>
          {parts().text} <Glyph icon={props.icon ?? null} emoji={emoji()} />
        </>
      )}
    </Show>
  )
}
