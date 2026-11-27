/** @jsxImportSource @solidjs/web */
// The running programme's card: where it stands, and what to do with it (migration-plan.md, C7b;
// was in Programmes.tsx). On the list and on the running programme's own screen.
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { fmtNum, todayISO } from '../../lib/format.ts'
import { nav } from '../../lib/nav.ts'
import {
  programmeStatus,
  pauseProgramme,
  resumeProgramme,
  endProgramme,
  repeatProgramme,
  programmeChip,
  REPEAT_BUMP,
} from '../../lib/programmes.ts'
import { sx } from '../../solid/sx.ts'
import { Button } from '../../components/ui.solid.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { styles } from '../Programmes.styles.ts'
import { weekSummary } from './programme-text.ts'

function confirmEnd(name: string) {
  confirmSheet({
    title: `End “${name || 'Programme'}”?`,
    message: 'Your plan from before it comes back.',
    confirmText: 'End programme',
    onConfirm: () =>
      useStore.getState().update((s) => {
        endProgramme(s)
      }),
  })
}

const update = (fn: Parameters<ReturnType<typeof useStore.getState>['update']>[0]) => useStore.getState().update(fn)

export default function RunningCard() {
  const S = useStore.select((s) => s.S)
  const st = createMemo(() => programmeStatus(S()))
  return (
    <Show when={st()}>
      {(st) => {
        const p = () => st().programme
        return (
          <div class="card prog-run">
            <div class="row between" style={{ gap: '8px' }}>
              <div style={{ 'min-width': '0' }}>
                <div class="lbl2">Running now</div>
                <div class="ttl prog-name">{p().name || 'Programme'}</div>
              </div>
              <span class="tag acc">{programmeChip(S())}</span>
            </div>
            <Show when={!st().done}>
              <div {...sx('prog-bar', styles.progBar)} aria-hidden="true">
                <span style={{ width: `${(st().week / st().weeks) * 100}%` }} />
              </div>
            </Show>
            <Show when={!st().done && st().current}>
              {(cur) => (
                <div class="small dim" style={{ 'margin-top': '6px' }}>
                  {weekSummary(cur(), S())}
                </div>
              )}
            </Show>
            <Show
              when={st().done}
              fallback={
                <div class="prog-actions">
                  <Show
                    when={st().paused}
                    fallback={
                      <Button
                        size="sm"
                        variant="tinted"
                        icon="pause"
                        onClick={() =>
                          update((s) => {
                            pauseProgramme(s)
                          })
                        }
                      >
                        Pause
                      </Button>
                    }
                  >
                    <Button
                      size="sm"
                      variant="tinted"
                      icon="play"
                      onClick={() =>
                        update((s) => {
                          resumeProgramme(s)
                        })
                      }
                    >
                      Resume
                    </Button>
                  </Show>
                  <Button size="sm" onClick={() => nav('/plan/prog/' + p().id)}>
                    Edit
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => confirmEnd(p().name)}>
                    End programme
                  </Button>
                </div>
              }
            >
              <div class="small" style={{ margin: '8px 0' }}>
                {`“${p().name || 'Programme'}” is done. Nicely lifted. What next?`}
              </div>
              <div class="prog-actions">
                <Button
                  size="sm"
                  variant="tinted"
                  onClick={() =>
                    update((s) => {
                      repeatProgramme(s, todayISO(), REPEAT_BUMP)
                    })
                  }
                >
                  Again, a bit heavier
                </Button>
                <Button
                  size="sm"
                  variant="tinted"
                  onClick={() =>
                    update((s) => {
                      repeatProgramme(s)
                    })
                  }
                >
                  Run it again
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    update((s) => {
                      endProgramme(s)
                    })
                  }
                >
                  Back to my plan
                </Button>
              </div>
              <div class="small dim" style={{ 'margin-top': '6px' }}>
                {`Heavier means every %1RM goes up ${fmtNum(REPEAT_BUMP)} points.`}
              </div>
            </Show>
          </div>
        )
      }}
    </Show>
  )
}
