/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { createEffect, createMemo, For, onCleanup, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { styles } from '../Settings.styles.ts'
import { ACCENTS, ACCENT_NAMES } from '../../lib/format.ts'
import { CUSTOM, accentKey, adjustedIn, applyAccent, cleanHex, inkOn, isGrey } from '../../lib/accent.ts'
import Icon from '../../components/Icon.solid.tsx'

/**
 * The presets, then one swatch for a colour of the user's own (lib/accent.ts). With no colour
 * of their own yet it is a rainbow ring, and a tap opens the system colour picker straight away.
 * Once there is one it is filled with it: a tap picks it again (it is kept while a preset is
 * chosen), and a tap on it while it is the accent opens the picker to change it. The picker is
 * the native <input type="color"> laid over the swatch, so the tap that opens it is the user's
 * own, which mobile browsers want.
 */
// How long the colour picker has to rest before a colour is saved, when the browser sends no
// `change` at the end (it should, once the picker closes).
const OWN_COLOR_SETTLE_MS = 400
const PRESETS = Object.entries(ACCENTS)

export function AccentSwatches() {
  const update = useStore.getState().update
  const key = useStore.select(({ S }) => accentKey(S))
  const own = useStore.select(({ S }) => cleanHex(S.accentCustom))
  const onCustom = createMemo(() => key() === CUSTOM)
  const pickPreset = (k: string) => {
    update((s) => {
      s.accent = k
    })
  }
  const pickOwn = (hex: string | null | undefined) => {
    const c = cleanHex(hex)
    if (!c) return
    const { S } = useStore.getState()
    if (accentKey(S) === CUSTOM && c === cleanHex(S.accentCustom)) return
    update((s) => {
      s.accent = CUSTOM
      s.accentCustom = c
    })
  }
  // Dragging previews the color immediately. Persist once on change, after an idle drag,
  // or when Settings closes, whichever comes first.
  let input: HTMLInputElement | undefined
  let pending: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  const commit = () => {
    clearTimeout(timer)
    const color = pending
    pending = null
    if (color) pickOwn(color)
  }
  const preview = (hex: string) => {
    const color = cleanHex(hex)
    if (!color) return
    const de = document.documentElement
    applyAccent(de, color, de.dataset.theme ?? '')
    pending = color
    clearTimeout(timer)
    timer = setTimeout(commit, OWN_COLOR_SETTLE_MS)
  }
  const hasInput = () => !own() || onCustom()
  createEffect(own, (color) => {
    if (!pending && input) input.value = color || '#a3e635'
  })
  onCleanup(commit)

  const ink = () => {
    const color = own()
    return color ? inkOn(color) : undefined
  }
  const notes = createMemo(() => {
    const color = own()
    if (!color || !onCustom()) return []
    const grey = isGrey(color)
    return [
      adjustedIn(color, 'dark') &&
        (grey
          ? 'Greys show lighter in dark mode, so buttons don’t look switched off.'
          : 'A touch lighter in dark mode, so you can still read it.'),
      adjustedIn(color, 'light') &&
        (grey
          ? 'Greys show darker in light mode, so buttons don’t look switched off.'
          : 'A touch darker in light mode, so you can still read it.'),
    ].filter((note): note is string => !!note)
  })
  return (
    <>
      <div class="swatches" style={{ 'flex-basis': '100%', 'padding-inline-start': '41px' }}>
        <For each={PRESETS}>
          {([k, c]) => (
            <button
              class={'swatch' + (key() === k ? ' on' : '')}
              style={{ background: c }}
              onClick={() => pickPreset(k)}
              aria-label={ACCENT_NAMES[k] || k}
            />
          )}
        </For>
        <Show
          when={hasInput()}
          fallback={
            <button
              class="swatch swatch-own"
              style={{ background: own() ?? undefined }}
              onClick={() => pickOwn(own())}
              aria-label="Your own color"
            />
          }
        >
          <span
            class={'swatch swatch-own' + (own() ? ' on' : ' unset')}
            style={{ background: own() ?? undefined, color: ink() }}
          >
            <Icon name={own() ? 'pencil' : 'plus'} />
            <input
              ref={(el) => {
                input = el
                el.value = untrack(own) || '#a3e635'
              }}
              type="color"
              {...sx('swatch-input', styles.swatchInput)}
              onInput={(e) => preview(e.currentTarget.value)}
              onChange={(e) => {
                pending = cleanHex(e.currentTarget.value) || pending
                commit()
              }}
              aria-label={own() ? 'Change your own color' : 'Pick your own color'}
            />
          </span>
        </Show>
      </div>
      <For each={notes()}>
        {(n) => (
          <span class="lrow-s swatch-note" style={{ 'flex-basis': '100%', 'padding-inline-start': '41px' }}>
            {n}
          </span>
        )}
      </For>
    </>
  )
}
