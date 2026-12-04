// Draws Lucide icons under the app icon names in icon-lucide.ts. The icon inherits text colour
// and uses 1em sizing with the stroke from --icon-stroke.
//
//   <Icon name="flame" />            inherits font-size through `1em` sizing
//   <Icon name="flame" size={28} />  an explicit pixel size
//
// A name Lucide has no counterpart for draws openGym's own drawing (icon-draw.tsx draws).
import { iconFrom } from './icon-draw.tsx'
import { CUSTOM_ICONS, LUCIDE_ICONS } from './icon-lucide.ts'

export { ICON_NAMES } from './icon-lucide.ts'
export type { IconProps } from './icon-draw.tsx'

const Icon = iconFrom(LUCIDE_ICONS, CUSTOM_ICONS)
export default Icon
