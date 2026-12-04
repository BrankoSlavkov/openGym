/** @jsxImportSource @solidjs/web */
// A Solid screen that threw (migration-plan.md, S8): the same last line of defence as the React
// screens' ErrorBoundary (components/ErrorBoundary.tsx). Contained to its page, so the tab bar is
// still a way out; the running workout, persisted, can be discarded when it is what keeps failing.
import * as stylex from '@stylexjs/stylex'
import { onSettled, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import Button from '../components/Button.solid.tsx'
import Icon from '../components/Icon.solid.tsx'
import { sx } from '../solid/sx.ts'

const styles = stylex.create({
  message: { marginTop: '18vh' },
  title: { fontWeight: 600, marginBottom: 6 },
  actionGap: { height: 8 },
})

export function ScreenFailed(props: { error: unknown }) {
  onSettled(() => console.error('RepLedger render error:', props.error))
  const active = useStore.select((s) => !!s.S.active)
  return (
    <div class="narrow">
      <div {...sx('empty', styles.message)}>
        <div class="ico">
          <Icon name="info" />
        </div>
        <div {...sx(null, styles.title)}>Something went wrong</div>
        This screen could not be drawn. Your data is safe on this device.
      </div>
      <Button variant="primary" icon="reset" onClick={() => location.reload()}>
        Reload RepLedger
      </Button>
      <Show when={active()}>
        <div {...sx(null, styles.actionGap)} />
        <Button
          variant="danger"
          icon="trash"
          onClick={() => {
            useStore.getState().update((s: { active: unknown }) => {
              s.active = null
            })
            location.reload()
          }}
        >
          Discard the running workout
        </Button>
      </Show>
    </div>
  )
}
