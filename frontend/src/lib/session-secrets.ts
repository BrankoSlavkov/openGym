// Browser-only credentials last for this page session and never enter synced state.
const memory = new Map<string, string>()
export async function secureGet(key: string) {
  return memory.get(key) || null
}
export async function secureSet(key: string, value: string) {
  const v = String(value || '').trim()
  if (v) memory.set(key, v)
  else memory.delete(key)
}
export async function secureRemove(key: string) {
  memory.delete(key)
}
