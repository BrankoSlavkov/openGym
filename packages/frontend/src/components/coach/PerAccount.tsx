/** @jsxImportSource @solidjs/web */
// Draws its children afresh for each account: what one typed, asked or was waiting for is dropped
// when another signs in.
import { For, type Component } from 'solid-js'
import { useStore } from '../../store/useStore.ts'

export default function PerAccount(props: { of: Component }) {
  const account = useStore.select((s) => s.user?.id ?? '')
  return (
    <For each={[account()]}>
      {() => {
        const View = props.of
        return <View />
      }}
    </For>
  )
}
