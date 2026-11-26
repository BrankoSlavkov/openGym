// The React part the Solid muscle explorer (MuscleExplorer.solid.tsx) still draws through
// <ReactIsland> (migration-plan.md, C2): the body map, which D5 converts with the other charts. Kept
// apart from shell/react-parts.ts so the explorer does not pull the shell's screens in. Deleted in F1.
export { default as BodyMap } from '../BodyMap.tsx'
