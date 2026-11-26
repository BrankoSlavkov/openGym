/** @jsxImportSource @solidjs/web */
// One header for every card on Home, in Solid (migration-plan.md, C1); the React one (CardHead.tsx)
// stays for the React cards and carries the design notes. The same markup and classes:
//
//   [icon]  eyebrow          .lbl2: what kind of card this is, or when
//           Title            the card's one answer
//           subtitle         optional
//                    [action]  at most one trailing control
//
// `icon` is a glyph in the app's tinted square (`tint`), or `glyph` any element drawn bare. `toggle`
// makes the lead, text and a chevron one button that folds the card. `open` makes the text the card's
// stretched primary button (.tap-host / .tap-main), named by the title and described by the eyebrow
// and subtitle; the trailing control stays a sibling above it, never inside it.
import { children, createUniqueId, Match, Show, Switch, type Element as SolidElement } from 'solid-js'
import { styles } from './CardHead.styles.ts'
import { sx } from '../solid/sx.ts'
import Icon from './Icon.solid.tsx'

type Haspopup = 'false' | 'true' | 'menu' | 'listbox' | 'tree' | 'grid' | 'dialog'

export interface CardHeadProps {
  icon?: string
  tint?: string
  glyph?: SolidElement
  eyebrow?: SolidElement
  title?: SolidElement
  sub?: SolidElement
  action?: SolidElement
  toggle?: { expanded: boolean; onToggle: (e: MouseEvent) => void }
  open?: { onClick: (e: MouseEvent) => void; haspopup?: Haspopup }
  class?: string
}

// A slot counts when it resolves to something: `false`, null and an empty list draw nothing.
const shown = (v: unknown) => v != null && v !== false && !(Array.isArray(v) && v.length === 0)

export default function CardHead(props: CardHeadProps) {
  const id = createUniqueId()
  // Each slot resolved once: reading an element prop twice would build it twice.
  const glyph = children(() => props.glyph)
  const eyebrow = children(() => props.eyebrow)
  const title = children(() => props.title)
  const sub = children(() => props.sub)
  const action = children(() => props.action)
  const hasEyebrow = () => shown(eyebrow())
  const hasSub = () => shown(sub())
  const lead = () => (
    <Switch>
      <Match when={shown(glyph())}>
        <span {...sx('card-head-g', styles.cardHeadG)} aria-hidden="true">
          {glyph()}
        </span>
      </Match>
      <Match when={props.icon}>
        {(name) => (
          <span class="lrow-i" style={props.tint ? { background: props.tint } : undefined} aria-hidden="true">
            <Icon name={name()} />
          </span>
        )}
      </Match>
    </Switch>
  )
  const text = () => (
    <span {...sx('card-head-t', styles.cardHeadT)}>
      <Show when={hasEyebrow()}>
        <span class="lbl2" id={id + 'e'}>
          {eyebrow()}
        </span>
      </Show>
      <span {...sx('card-head-title', styles.cardHeadTitle)} id={id + 't'}>
        {title()}
      </span>
      <Show when={hasSub()}>
        <span {...sx('card-head-sub', styles.cardHeadSub)} id={id + 's'}>
          {sub()}
        </span>
      </Show>
    </span>
  )
  const describedBy = () => [hasEyebrow() && id + 'e', hasSub() && id + 's'].filter(Boolean).join(' ') || undefined
  return (
    <div class={'card-head' + (props.class ? ' ' + props.class : '')}>
      <Switch
        fallback={
          <span class="card-head-main">
            {lead()}
            {text()}
          </span>
        }
      >
        <Match when={props.toggle}>
          {(toggle) => (
            <button
              type="button"
              class="card-head-main card-head-toggle"
              aria-expanded={toggle().expanded ? 'true' : 'false'}
              onClick={(e) => toggle().onToggle(e)}
            >
              {lead()}
              {text()}
              <Icon name={toggle().expanded ? 'chevronUp' : 'chevronDown'} class="chev" />
            </button>
          )}
        </Match>
        <Match when={props.open}>
          {(open) => (
            <button
              type="button"
              class="card-head-main tap-main"
              onClick={(e) => open().onClick(e)}
              aria-haspopup={open().haspopup}
              aria-labelledby={id + 't'}
              aria-describedby={describedBy()}
            >
              {lead()}
              {text()}
            </button>
          )}
        </Match>
      </Switch>
      {action()}
    </div>
  )
}
