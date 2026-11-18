/* Fork: small type guards for values that arrive untyped (a parsed body, a JSON file, a caught
 * error). Typing only: each one answers what the code it replaces already checked by hand. */

/** A plain JSON object (not null, not an array). */
export const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** `v` when it is an object, else an empty one: for reading optional fields off untrusted input. */
export const asRecord = (v: unknown): Record<string, unknown> => (isRecord(v) ? v : {});

/** A caught error's `code` (ENOENT, ECONNREFUSED, ...), when it has one. */
export const errCode = (e: unknown): unknown =>
  e && typeof e === 'object' && 'code' in e ? e.code : undefined;

/** A caught error's message, as `e.message` read it (undefined when there is none). */
export const errMessage = (e: unknown): string | undefined =>
  e && typeof e === 'object' && 'message' in e && typeof e.message === 'string' ? e.message : undefined;

/** The value at `path` inside nested JSON objects, or undefined (what `v?.a?.b` read untyped). */
export const at = (v: unknown, ...path: string[]): unknown => {
  let cur = v;
  for (const k of path) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = Reflect.get(cur, k);
  }
  return cur;
};
