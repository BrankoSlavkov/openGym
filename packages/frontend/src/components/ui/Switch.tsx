/** @jsxImportSource @solidjs/web */
// The on/off switch (Solid; the React one is in ui.tsx). Named `Switch` like the React control:
// import Solid's own <Switch> under another name in a file that needs both.
import { omit, onSettled } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'

type SwitchProps = Omit<ComponentProps<'button'>, 'onChange' | 'class' | 'children'> & {
  checked?: boolean
  onChange: (checked: boolean) => void
}

export default function Switch(props: SwitchProps) {
  const rest = omit(props, 'checked', 'onChange', 'disabled')
  let el: HTMLButtonElement | undefined
  // A switch nobody named takes the title of the list row it sits in, and follows it when the
  // title changes: without it a screen reader said only "switch, on" for about fifty of them.
  // A caller's own aria-label always wins.
  onSettled(() => {
    const title = el?.closest('.lrow')?.querySelector('.lrow-t')
    if (!el || !title || props['aria-label'] || props['aria-labelledby']) return
    const button = el
    const name = () => {
      const t = title.textContent?.trim()
      if (t && !props['aria-label']) button.setAttribute('aria-label', t)
    }
    name()
    const watch = new MutationObserver(name)
    watch.observe(title, { childList: true, characterData: true, subtree: true })
    return () => watch.disconnect()
  })
  return (
    <button
      {...rest}
      ref={(n) => (el = n)}
      role="switch"
      aria-checked={props.checked ? 'true' : 'false'}
      disabled={props.disabled}
      class={{ sw: true, on: !!props.checked }}
      onClick={() => props.onChange(!props.checked)}
    >
      <span class="knob" />
    </button>
  )
}
