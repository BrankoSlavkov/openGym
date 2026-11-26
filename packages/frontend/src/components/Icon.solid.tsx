/** @jsxImportSource @solidjs/web */
// Icons in Solid (migration-plan.md, S8): Lucide (@lucide/solid) under the app's own icon names
// (icon-lucide.solid.ts), with the app's sizing: `icn` class, 1em square, stroke from --icon-stroke,
// so an icon inherits the text colour and size of whatever it sits in, like the React Icon.
//
//   <Icon name="flame" />            inherits font-size through `1em` sizing
//   <Icon name="flame" size={28} />  an explicit pixel size
//
// A name Lucide has no counterpart for draws openGym's own drawing (icon-draw.solid.tsx draws).
import { iconFrom } from './icon-draw.solid.tsx'
import { CUSTOM_ICONS, LUCIDE_ICONS } from './icon-lucide.solid.ts'

export { ICON_NAMES } from './icon-lucide.solid.ts'
export type { IconProps } from './icon-draw.solid.tsx'

const Icon = iconFrom(LUCIDE_ICONS, CUSTOM_ICONS)
export default Icon
