// The React parts the Solid Plan screen (Plan.solid.tsx, migration-plan.md C7a) still draws through
// <ReactIsland> or calls. Kept apart from shell/react-parts.ts so they stay in Plan's own chunk. A
// batch that converts one removes its line; deleted in F1.
export { default as MiniBodyMap } from '../../components/MiniBodyMap.tsx' // D5a/D5b
export { routineFromWorkoutSheet } from '../../components/RoutineFromWorkout.tsx' // C7b
export { printWholePlan } from '../../components/sheets/print-plan.tsx' // C7b (PrintPlanSheet)
