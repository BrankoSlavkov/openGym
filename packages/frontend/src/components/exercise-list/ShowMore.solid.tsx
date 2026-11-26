/** @jsxImportSource @solidjs/web */
// "Show more" at the foot of a long exercise list (the Library, the muscle explorer; Solid,
// migration-plan.md C2). It loads the next page by itself as it comes near the screen
// (primitives/create-auto-more.ts); drawn only while there is more, so the watch ends with it.
import { createAutoMore } from '../../primitives/create-auto-more.ts'
import Button from '../Button.solid.tsx'

export default function ShowMore(props: { onMore: () => void }) {
  const ref = createAutoMore(() => props.onMore())
  return (
    <>
      <div style={{ height: '10px' }} />
      <Button ref={ref} onClick={() => props.onMore()}>
        Show more
      </Button>
    </>
  )
}
