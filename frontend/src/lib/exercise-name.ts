// How an exercise's name is shown. Catalogue names are stored lower-case and title-cased by CSS
// (the `capitalize` class); your own exercises and other names (#903) are shown as typed.
import { shownNameOf } from './exercise-aliases.ts'

type Named = { id?: string; n?: string; custom?: boolean } | null | undefined

/** The name an exercise is shown by: one of its other names when chosen (#903), else its own. */
export const exerciseNameFor = (ex: Named): string => shownNameOf(ex) || exerciseOwnName(ex)

/** The exercise's own name, whatever other name it is shown by. */
export const exerciseOwnName = (ex: Named): string => ex?.n || ''

// lib/exercises.ts knows which exercises are your own (isCustomEx, by where they live) and says
// so here once it has loaded; this module stays free of the catalogue. Until then the flag decides.
let isOwnExercise = (ex: Named): boolean => ex?.custom === true
export const bindOwnExercise = (fn: (ex: Named) => boolean) => {
  isOwnExercise = fn
}

/** The class for the element holding exerciseNameFor(ex): title-case catalogue names only. */
export const exerciseNameClass = (ex: Named): string => (shownNameOf(ex) ? '' : exerciseOwnNameClass(ex))

/** The class for the element holding exerciseOwnName(ex). Your own exercise keeps its casing. */
export const exerciseOwnNameClass = (ex: Named): string => (isOwnExercise(ex) ? '' : 'capitalize')

/** For an element whose own CSS title-cases (a chip, the circuit timer): 'nocap' where the name
    carries its own casing (your own exercise, another name). */
export const exerciseAsTypedClass = (ex: Named): string => (exerciseNameClass(ex) ? '' : 'nocap')
