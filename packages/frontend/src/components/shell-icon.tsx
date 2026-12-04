/** @jsxImportSource @solidjs/web */
// The icons the shell bar draws on the first load (TabBar, SyncBanner, ScrollTopButton;
// migration-plan.md, A3): the same Lucide drawings under the same names as Icon.solid.tsx, without
// the full name map, which would put every icon into the initial bundle.
import LArrowUp from '@lucide/solid/icons/arrow-up'
import LCalendar from '@lucide/solid/icons/calendar'
import LChartColumn from '@lucide/solid/icons/chart-column'
import LCloud from '@lucide/solid/icons/cloud'
import LCloudOff from '@lucide/solid/icons/cloud-off'
import LDumbbell from '@lucide/solid/icons/dumbbell'
import LHouse from '@lucide/solid/icons/house'
import LLock from '@lucide/solid/icons/lock'
import LPlay from '@lucide/solid/icons/play'
import LRotateCcw from '@lucide/solid/icons/rotate-ccw'
import LTriangleAlert from '@lucide/solid/icons/triangle-exclamation-point'
import LX from '@lucide/solid/icons/x'
import { iconFrom } from './icon-draw.solid.tsx'

export const SHELL_ICONS = {
  house: LHouse,
  calendar: LCalendar,
  play: LPlay,
  chart: LChartColumn,
  dumbbell: LDumbbell,
  arrowUp: LArrowUp,
  cloud: LCloud,
  cloudSlash: LCloudOff,
  reset: LRotateCcw,
  warning: LTriangleAlert,
  lock: LLock,
  xmark: LX,
}

const ShellIcon = iconFrom(SHELL_ICONS, {})
export default ShellIcon
