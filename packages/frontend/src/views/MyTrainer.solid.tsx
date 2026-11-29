/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { SharingPage } from './my-trainer/SharingPage.solid.tsx'

export default function MyTrainerPage() {
  const session = useStore.select((s) => s.config?.trainers?.on && s.user?.id)
  return (
    <Show when={session()} keyed>
      <SharingPage />
    </Show>
  )
}
