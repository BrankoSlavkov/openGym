/** @jsxImportSource @solidjs/web */
// One header for every card on Home (redesign 1.4.5, P2; in Solid since C1, the React one went with
// F-prep). Home used to show five header styles on one screen: Recovery a tinted square and a 13px
// line, Challenges an eyebrow over a 16/600 title, Check-in two equal lines, Body weight a grey 13px
// label, the streak a 22px headline. Now each card asks its question the same way:
//
//   [icon]  eyebrow          13px, secondary grey (.lbl2): what kind of card this is, or when
//           Title            17/600: the card's one answer
//           subtitle         13-15px, secondary grey (optional)
//                    [action]  at most one trailing control (×, a chevron, Log)
//
// `icon` is a glyph name drawn in the app's tinted square (`tint`, default the accent), or `glyph`
// any element drawn bare (the streak's flame). `toggle` makes the icon, text and a chevron one button
// that folds the card (Challenges). The heading is a div, not an h2: the cards are peers on a
// scrolling page and the screen's one heading is the page title.
//
// `open` makes the card open something (the recap's sheet, the streak's calendar, Check in) without
// the card itself being a button (card dismiss pass, 1.4.4). The text becomes the card's one primary
// button, named by the title and described by the eyebrow and subtitle, and its ::after stretches
// over the whole card (index.css .tap-host / .tap-main). The trailing control is a sibling layered
// above it, never inside it: a tap on the × only puts the card away, the card's press scale answers
// only the primary, and a screen reader meets two plain buttons instead of a button in a button.
// The card that uses it carries `tap-host`. open = { onClick, haspopup }.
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
