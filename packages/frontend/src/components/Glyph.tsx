/** @jsxImportSource @solidjs/web */
// A picture that stands for something in the app (the warm-up flame, a medal), in Solid (the React
// one is Glyph.tsx): openGym's own icon, or the system's emoji for those who like them (Settings →
// Icons, `S.icons === 'emoji'`). Both are in the page; data-icons on <html> and the compiled
// selector styles show one, so nothing redraws when the choice changes.
//
// `icon` may be null where the emoji is extra: with openGym icons it is then just left out.
// Decorative either way: what it means is in the text beside it, or in `label`.
import { Show, type Element as SolidElement } from 'solid-js'
import { splitEmoji } from '../lib/split-emoji.ts'
import { sx } from '../solid/sx.ts'
import { iconStyles } from './Icon.styles.ts'
import Icon from './Icon.solid.tsx'

export { splitEmoji }

export default function Glyph(props: { icon?: string | null; emoji?: SolidElement; label?: string; class?: string }) {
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
