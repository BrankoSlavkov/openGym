// The React components and sheets the Solid Focus view still uses (migration-plan.md, D9), drawn
// through <ReactIsland> or called. A list of its own: shell/react-parts.ts
// loads the workout, which Focus is part of. A batch that converts one removes its line.
export { TempoTag, tempoGuideSheet } from '../../components/Tempo.tsx' // E (Tempo)
export { BandChips } from '../../components/Bands.tsx' // E (Bands)
export { default as CardioEffortChip } from '../../components/CardioEffortChip.tsx' // E
