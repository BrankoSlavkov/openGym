// The openGym control set in Solid (migration-plan.md, A1): the Solid side of ui.tsx, one file per
// control under ui/. Every input is built here rather than styled on top of a native widget, with
// the same classes as the React controls so a converted screen looks the same.
//
// Shared rules: every control is driven by (value, onChange), no internal source of truth; hit
// targets are ≥44px; :active answers a touch; focus-visible draws a ring, a pointer never does.
export { numWidthCh, SLIDER_GRAB_PX, VALUE_BESIDE_MAX } from './ui-core.ts'
export { default as NumberField, type NumberFieldProps } from './ui/NumberField.tsx'
export { TextField, TextArea, SearchField } from './ui/fields.tsx'
export { default as Switch } from './ui/Switch.tsx'
export { default as Segmented } from './ui/Segmented.tsx'
export { default as Slider } from './ui/Slider.tsx'
export { default as Check } from './ui/Check.tsx'
export { Section, Row, type RowProps } from './ui/list.tsx'
export { SelectRow, openSelectSheet, MenuButton } from './ui/select.tsx'
export { MultiSelectRow } from './ui/multi-select.tsx'
export type { ChoiceValue, Option } from './ui/types.ts'
export { default as Stepper, type StepperProps } from './Stepper.tsx'
export { default as Button } from './Button.tsx'
