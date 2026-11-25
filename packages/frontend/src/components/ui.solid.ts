// The openGym control set in Solid (migration-plan.md, A1): the Solid side of ui.tsx, one file per
// control under ui/. Every input is built here rather than styled on top of a native widget, with
// the same classes as the React controls so a converted screen looks the same.
//
// Shared rules: every control is driven by (value, onChange), no internal source of truth; hit
// targets are ≥44px; :active answers a touch; focus-visible draws a ring, a pointer never does.
export { numWidthCh, SLIDER_GRAB_PX, VALUE_BESIDE_MAX } from './ui-core.ts'
export { default as NumberField, type NumberFieldProps } from './ui/NumberField.solid.tsx'
export { TextField, TextArea, SearchField } from './ui/fields.solid.tsx'
export { default as Switch } from './ui/Switch.solid.tsx'
export { default as Segmented } from './ui/Segmented.solid.tsx'
export { default as Slider } from './ui/Slider.solid.tsx'
export { default as Check } from './ui/Check.solid.tsx'
export { Section, Row, type RowProps } from './ui/list.solid.tsx'
export { SelectRow, openSelectSheet, MenuButton } from './ui/select.solid.tsx'
export { MultiSelectRow } from './ui/multi-select.solid.tsx'
export type { ChoiceValue, Option } from './ui/types.ts'
export { default as Stepper, type StepperProps } from './Stepper.solid.tsx'
export { default as Button } from './Button.solid.tsx'
