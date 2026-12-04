/** @jsxImportSource @solidjs/web */
import { createSignal, onSettled, onCleanup, Show, Switch as SolidSwitch, Match } from 'solid-js'
import { readMember, type MemberDetail } from '../../components/trainer-types.ts'
import { useUI } from '../../store/useUI.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import { loadTrainerMember } from '../../data/trainer.solid.ts'
import { Button } from '../../components/ui.solid.ts'
import { MemberActions } from './MemberActions.solid.tsx'

export function Detail(props: { id: string; onBack?: () => void; reloadList: () => void }) {
  const toast = useUI.getState().toast
  const [detail, setDetail] = createSignal<MemberDetail | null>(null)
  const [err, setErr] = createSignal<string | null>(null)
  const [more, setMore] = createSignal(false)
  let active = true
  let revision = 0
  onCleanup(() => {
    active = false
  })

  const load = () => {
    if (!active) return
    const request = ++revision
    setMore(false)
    return loadTrainerMember(props.id)
      .then((raw) => {
        if (!active || request !== revision) return
        setDetail(readMember(raw))
        setErr(null)
      })
      .catch((e) => {
        if (active && request === revision) setErr(trainerError(e))
      })
  }
  onSettled(() => {
    void load()
  })

  const older = () => {
    const cursor = detail()?.workouts?.next
    if (!cursor || more()) return
    const request = revision
    setMore(true)
    loadTrainerMember(props.id, cursor)
      .then((raw) => {
        if (!active || request !== revision) return
        const page = readMember(raw)
        setDetail(
          (current) =>
            current && {
              ...current,
              workouts: {
                list: [...(current.workouts?.list || []), ...(page.workouts?.list || [])],
                next: page.workouts?.next ?? null,
              },
            },
        )
      })
      .catch((e) => {
        if (active && request === revision) toast(trainerError(e))
      })
      .finally(() => {
        if (active && request === revision) setMore(false)
      })
  }

  return (
    <SolidSwitch>
      <Match when={err()}>
        <div class="tr-detail">
          <p class="tr-empty" role="alert">
            {err()}
          </p>
          <Show when={props.onBack}>
            <Button onClick={() => props.onBack?.()}>Back</Button>
          </Show>
        </div>
      </Match>
      <Match when={!detail()}>
        <div class="tr-detail">
          <p class="muted small tr-pad">Loading…</p>
        </div>
      </Match>
      <Match when={detail()?.member && detail()}>
        {(data) => (
          <MemberActions
            d={data()}
            onBack={props.onBack}
            more={more()}
            older={older}
            reload={load}
            reloadList={props.reloadList}
          />
        )}
      </Match>
    </SolidSwitch>
  )
}
