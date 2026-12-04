// Stand-ins for SetVideo, WorkoutThumb and Media in the workout tests.
// A factory imports them: vi.mock('../components/WorkoutThumb.tsx', async () =>
//   ({ default: (await import('./workout/workout-stubs.test-util.tsx')).ThumbStub, hasWorkoutMedia: () => true }))

export function ThumbStub(props: { onExpand: () => void }) {
  return <button class="wthumb" aria-label="Expand" onClick={() => props.onExpand()} />
}

export function SetVideoBadgeStub(props: { open: boolean; onToggle: () => void }) {
  return (
    <button class="fv-badge" aria-expanded={props.open ? 'true' : 'false'} onClick={() => props.onToggle()}>
      Form video
    </button>
  )
}

export function ActiveSetVideoStub(props: { m: { hash: string }; at: { entry: number; set: number } }) {
  return <div class="fv-inline" data-hash={props.m.hash} data-at={props.at.entry + ':' + props.at.set} />
}

export const Nothing = () => null
