// The React parts the Solid routine editor (RoutineEdit.solid.tsx, migration-plan.md D8) still draws
// through <ReactIsland> or calls. Kept apart from shell/react-parts.ts, which the shell loads at
// start, so these stay in the editor's own chunk. A batch that converts one removes its line;
// deleted in F1.
export { default as BodyMap } from '../../components/BodyMap.tsx' // D5a/D5b
export { RoutineFolderRow } from '../../components/RoutineFolder.tsx' // C7a
export { shareRoutineSheet } from '../../components/RoutineShare.tsx' // C7a
export { printPlanSheet } from '../../components/sheets/print-plan.tsx' // C7b (PrintPlanSheet)
