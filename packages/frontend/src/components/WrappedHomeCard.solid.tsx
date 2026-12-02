/** @jsxImportSource @solidjs/web */
// Home, from Dec 1 to Jan 31: "Your 2026 in openGym is ready", until it is opened or put away. In
// Solid (migration-plan.md, A6; was WrappedHomeCard in WrappedEntry.tsx). The stories load on first
// open (WrappedLayer.solid.tsx in the shell).
import { Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { openWrapped } from '../lib/wrapped-ui.ts'
import { homeCardYear, wrappedNow, withYear } from '../lib/wrapped.ts'
import type { AppState } from '../lib/domain-types.ts'
import Button from './Button.solid.tsx'
import CardHead from './CardHead.solid.tsx'
import Icon from './Icon.solid.tsx'
import { EmojiText } from './Glyph.solid.tsx'

export default function WrappedHomeCard(props: { S: AppState }) {
  const year = () => homeCardYear(props.S, wrappedNow())
  return (
    <Show when={year()}>
      {(y) => (
        <div class="card wr-home" data-wrapped-home>
          <CardHead
            icon="sparkles"
            eyebrow="Your year in RepLedger"
            title={<EmojiText text={`Your ${String(y())} in RepLedger is ready 🎉`} />}
            sub="Workouts, records and one very honest personality test. Tap to see your year."
            action={
              <button
                type="button"
                class="iconbtn wr-x"
                aria-label="Not now"
                onClick={() =>
                  useStore.getState().update((s) => {
                    s.wrapped = withYear(s, 'dismissed', y())
                  })
                }
              >
                <Icon name="xmark" />
              </button>
            }
          />
          <Button variant="primary" icon="sparkles" onClick={() => openWrapped(y())}>
            Show me my year
          </Button>
        </div>
      )}
    </Show>
  )
}
