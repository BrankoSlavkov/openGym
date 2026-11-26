// The React parts the Solid exercise picture (Media.solid.tsx, Thumb.solid.tsx) still draws through
// <ReactIsland> (migration-plan.md, C2): a custom exercise's own media, your own media on a built-in,
// its switch, and the YouTube cards. Kept apart from shell/react-parts.ts so the circuit player, the
// Library and the muscle explorer do not pull the shell's screens in. F-prep converts these (CustomMedia,
// OwnExerciseMedia) and empties this file; deleted in F1.
export { default as CustomMedia, CustomThumb, LinkCard } from './CustomMedia.tsx'
export { OwnMediaFlip } from './OwnExerciseMedia.tsx'
