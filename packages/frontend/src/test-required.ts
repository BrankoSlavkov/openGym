/** A test that reads or acts on a value requires its fixture or DOM lookup to contain it. */
export function requiredTestValue<T>(value: T | null | undefined): NonNullable<T> {
  if (value == null) throw new Error('Expected the test value to be present')
  return value
}
