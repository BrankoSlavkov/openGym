/** @jsxImportSource @solidjs/web */
// Stand-ins the workout tests draw instead of the media pieces (migration-plan.md, E3b): the
// React Workout.test.tsx stood in for SetVideo, WorkoutThumb and Media with these same elements.
// A factory imports them: vi.mock('../components/WorkoutThumb.solid.tsx', async () =>
//   ({ default: (await import('./workout/workout-stubs.test-util.solid.tsx')).ThumbStub, hasWorkoutMedia: () => true }))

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
