// Accessible names for controls that repeat down a list (P4, 1.4.5).
//
// A routine has a "Remove" per exercise, a workout a "Decrease" per set, History a "Details" per
// row. On screen the row says which one a button belongs to; a screen reader moving from button
// to button hears the same word five times. So the name carries what the button acts on, and the
// visible text stays as it is: the name goes into aria-label only.
//
// Two shapes:
//   - a sentence with the thing in it: `Remove ${said(name)}`, `Delete ${said(name)}`.
//   - everything else: nameIn(thing, label), "Barbell Curl: More", "Set 2: Weight (kg)". The
//     thing comes first, so swiping down a list the difference is heard at once.

/** A name as it goes into a sentence: '' for none. */
export const said = (name: unknown) => (name == null ? '' : String(name as string))

/** `label` for one thing in a list: "Set 2: Weight (kg)". Without one of the two, the other. */
export const nameIn = (thing: unknown, label?: string | null | undefined) => {
  if (thing == null || thing === '') return label ?? ''
  if (label == null || label === '') return String(thing as string)
  return `${said(thing)}: ${label}`
}
