/** @jsxImportSource @solidjs/web */
import { sx } from '../solid/sx.ts'
import { styles } from './TrainerPhotos.styles.ts'
import { createSignal, createMemo, For, Show } from 'solid-js'
import { Button } from './ui.solid.ts'
import type { Photo } from './trainer-photos/create-photo.solid.ts'
import { Thumb } from './trainer-photos/Thumb.solid.tsx'
import { Big } from './trainer-photos/Big.solid.tsx'

type Photos = { count: number; items?: Photo[] }

const PAGE = 9

/** `photos` is the projection's { count, last, items }; `memberId` null means "it's me". */
export default function TrainerPhotos(props: { photos?: Photos | null; memberId?: string | null }) {
  const [shown, setShown] = createSignal(PAGE)
  const [open, setOpen] = createSignal<Photo | null>(null)
  const items = createMemo(() => props.photos?.items || [])
  return (
    <div class="tr-card">
      <div class="tr-card-t">
        Progress photos
        <Show when={props.photos && props.photos.count > 0}>
          <span class={sx('tr-ph-n', styles.trPhN).class}> {props.photos?.count}</span>
        </Show>
      </div>
      <Show when={!items().length}>
        <p class="tr-empty">No progress photos yet.</p>
      </Show>
      <Show when={open()} keyed>
        {(photo) => <Big p={photo} memberId={props.memberId ?? null} onClose={() => setOpen(null)} />}
      </Show>
      <Show when={items().length > 0}>
        <div class={sx('tr-ph-grid', styles.trPhGrid).class}>
          <For each={items().slice(0, shown())}>
            {(p) => <Thumb p={p} memberId={props.memberId ?? null} onOpen={setOpen} />}
          </For>
        </div>
      </Show>
      <Show when={items().length > shown()}>
        <div class="tr-wo-a">
          <Button size="sm" onClick={() => setShown(shown() + PAGE)}>
            Show more
          </Button>
        </div>
      </Show>
      <Show when={props.photos && props.photos.count > items().length && items().length <= shown()}>
        <p class="tr-tile-s">{`The newest ${items().length} are here.`}</p>
      </Show>
    </div>
  )
}
