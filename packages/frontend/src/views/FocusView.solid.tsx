/** @jsxImportSource @solidjs/web */
// The Focus layout of the workout, one set at a time, in Solid: the React FocusView.tsx's twin
// (migration-plan.md, D9). What it shows, says and does is plain modules in focus/, shared with the
// React view; its parts are focus/*.solid.tsx. Not drawn yet: the workout screen is React until E1
// to E5, which gives this one live props (blockProps of the current exercise).
import { Show } from 'solid-js'
import Button from '../components/Button.solid.tsx'
import Icon from '../components/Icon.solid.tsx'
import { menuSheet } from '../components/sheets/MenuSheet.solid.tsx'
import { effortPickerSheet } from '../components/sheets/solid-sheets-lazy.ts'
import { sx } from '../solid/sx.ts'
import { styles as x } from './FocusView.styles.ts'
import { createFocus, type Focus } from './focus/create-focus.solid.ts'
import FocusContext from './focus/FocusContext.solid.tsx'
import FocusHeader from './focus/FocusHeader.solid.tsx'
import FocusSet from './focus/FocusSet.solid.tsx'
import { setMenu } from './focus/focus-menus.ts'
import type { FocusViewProps } from './focus/focus-props.ts'
import Prescription from './focus/Prescription.solid.tsx'
import SetPager from './focus/SetPager.solid.tsx'
import SupersetBar from './focus/SupersetBar.solid.tsx'

function FocusActions(props: { f: Focus }) {
  const f = props.f
  return (
    <>
      <Button
        class={sx(null, x.complete).class}
        variant="primary"
        icon="check"
        data-tour="tick"
        aria-label="Complete set"
        onClick={() => f.act().complete()}
      >
        {f.done() ? 'Completed' : 'Complete'}
      </Button>
      <div {...sx(null, x.secondary)}>
        <button
          {...sx(null, x.skip)}
          aria-label="Skip set"
          disabled={f.setIdx() >= f.entry().sets.length - 1}
          onClick={() => f.act().selectSet(f.setIdx() + 1)}
        >
          <Icon name="play" />
          Skip
        </button>
        <button
          {...sx('iconbtn', x.secondaryMenu)}
          aria-label="Set menu"
          onClick={() => menuSheet(setMenu(f.at(), effortPickerSheet))}
        >
          <Icon name="more" />
        </button>
      </div>
    </>
  )
}

export default function FocusView(props: FocusViewProps) {
  const f = createFocus(props)
  return (
    // The parent shows Focus only on an exercise of the running session; nothing once it is gone.
    <Show when={f.present()}>
      <div {...sx(null, x.view)} data-testid="focus-view">
        <div {...sx('focus-card', x.card)}>
          <Show when={props.unit.length > 1}>
            <SupersetBar f={f} />
          </Show>
          <FocusHeader f={f} />
          <FocusContext f={f} />
          <Prescription f={f} />
          <Show when={f.locked()}>
            <p {...sx(null, x.lockNote)} role="status">
              {`Complete set ${f.firstOpen() + 1} to edit this one.`}
            </p>
          </Show>
          <FocusSet f={f} />
          <FocusActions f={f} />
        </div>
        <SetPager f={f} />
      </div>
    </Show>
  )
}
