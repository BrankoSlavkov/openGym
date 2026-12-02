/** @jsxImportSource @solidjs/web */
import { For } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { styles } from './ShareWorkout.styles.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { BRAND } from '../lib/card-draw.ts'
import { pickedColor, SHARE_BG_PRESETS, SHARE_INK_PRESETS, SHARE_HI_PRESETS } from '../lib/share-card.ts'
import { Segmented } from './ui.solid.ts'
import type { Preference } from './share-workout.ts'

// The swatches of one colour row: what each preset is called and what it shows.
const BG_NAMED = { brand: BRAND.ink, black: '#000000', white: '#ffffff' }
const INK_NAMED = { white: '#ffffff', black: '#000000', brand: BRAND.green }
const HI_NAMED = { brand: BRAND.green, white: '#ffffff', black: '#000000' }
const SWATCH_LABEL = () => ({
  auto: 'Auto',
  brand: 'RepLedger dark',
  black: 'Black',
  white: 'White',
  accent: 'Accent',
  clear: 'See-through',
})
const INK_LABEL = () => ({ auto: 'Auto', white: 'White', black: 'Black', brand: 'RepLedger green' })
const HI_LABEL = () => ({ auto: 'Accent', brand: 'RepLedger green', white: 'White', black: 'Black' })

/** One row of colour swatches, with a custom colour at its end. Each swatch carries its name, not
 *  only its colour, so the row reads without colour vision. */
function ColorRow(props: {
  title: string
  value: string
  presets: readonly string[]
  labels: () => Record<string, string>
  named: Record<string, string>
  acc: string
  onPick: (choice: string) => void
}) {
  const custom = () => props.value.startsWith('#')
  const names = () => props.labels()
  return (
    <div class="sharew-color" role="group" aria-label={props.title}>
      <div class="small muted sharew-h">{props.title}</div>
      <div class={'sharew-swatches ' + sx(null, styles.sharewSwatches).class}>
        <For each={props.presets}>
          {(id) => {
            const c = () => (id === 'auto' ? null : id === 'clear' ? null : pickedColor(id, props.named, props.acc))
            return (
              <button
                type="button"
                class={'sharew-sw' + (props.value === id ? ' on' : '')}
                aria-pressed={props.value === id ? 'true' : 'false'}
                aria-label={nameIn(props.title, names()[id] ?? id)}
                onClick={() => props.onPick(id)}
              >
                <span
                  class={'sharew-dot' + (id === 'clear' ? ' is-clear' : id === 'auto' ? ' is-auto' : '')}
                  style={{ background: c() ?? undefined }}
                  aria-hidden="true"
                />
                <span>{names()[id] ?? id}</span>
              </button>
            )
          }}
        </For>
        <label class={'sharew-sw' + (custom() ? ' on' : '')}>
          <span
            class="sharew-dot is-custom"
            style={custom() ? { background: props.value } : undefined}
            aria-hidden="true"
          />
          <span>Custom</span>
          <input
            type="color"
            class={'sharew-cpick ' + sx(null, styles.sharewCpick).class}
            aria-label={`Custom colour for ${props.title}`}
            value={custom() ? props.value : '#a3e635'}
            onInput={(e) => props.onPick(e.currentTarget.value)}
          />
        </label>
      </div>
    </div>
  )
}
export function ShareWorkoutOptions(props: {
  pref: Preference
  accent: string
  set: (patch: Partial<Preference>) => void
}) {
  return (
    <>
      <div class="share-opts">
        {props.pref.template !== 'sticker' && (
          <Segmented
            value={props.pref.format}
            onChange={(format) => props.set({ format })}
            options={[
              { value: 'story', label: 'Story 9:16' },
              { value: 'portrait', label: 'Portrait 4:5' },
              { value: 'square', label: 'Square 1:1' },
            ]}
          />
        )}
        {props.pref.template !== 'photo' && (
          <Segmented
            value={props.pref.look}
            onChange={(look) => props.set({ look })}
            options={[
              { value: 'dark', icon: 'moon', label: 'Dark' },
              { value: 'light', icon: 'sun', label: 'Light' },
              { value: 'accent', label: 'Accent' },
            ]}
          />
        )}
      </div>

      {/* Colours of one's own (beta 11-08). The background only where the card has paper of
        its own; the logo always keeps the brand, on its badge where the paper is not its own. */}
      <div class={'sharew-colors ' + sx(null, styles.sharewColors).class}>
        {(props.pref.template === 'classic' || props.pref.template === 'lifts') && (
          <ColorRow
            title="Background"
            value={props.pref.bg}
            presets={SHARE_BG_PRESETS}
            labels={SWATCH_LABEL}
            named={BG_NAMED}
            acc={props.accent}
            onPick={(bg) => props.set({ bg })}
          />
        )}
        <ColorRow
          title="Text"
          value={props.pref.ink}
          presets={SHARE_INK_PRESETS}
          labels={INK_LABEL}
          named={INK_NAMED}
          acc={props.accent}
          onPick={(ink) => props.set({ ink })}
        />
        <ColorRow
          title="Highlights"
          value={props.pref.hi}
          presets={SHARE_HI_PRESETS}
          labels={HI_LABEL}
          named={HI_NAMED}
          acc={props.accent}
          onPick={(hi) => props.set({ hi })}
        />
        {props.pref.bg === 'clear' && (props.pref.template === 'classic' || props.pref.template === 'lifts') && (
          <p class="small muted sharew-hint">
            A see-through PNG: only the type, the tiles and the logo. Lay it over anything.
          </p>
        )}
      </div>
    </>
  )
}
