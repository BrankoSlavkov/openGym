// Compatibility for the React streak-rule tests while that batch migrates.
import { SolidIsland } from '../shell/SolidIsland.tsx'
import { createComponent } from 'solid-js'
import { StreakHowTo as SolidHowTo, WeekNote as SolidWeekNote } from './StreakCalendar.solid.tsx'

export function StreakHowTo(props: Parameters<typeof SolidHowTo>[0]) {
  return <SolidIsland view={() => createComponent(SolidHowTo, props)} />
}

export function WeekNote(props: Parameters<typeof SolidWeekNote>[0]) {
  return <SolidIsland view={() => createComponent(SolidWeekNote, props)} />
}
