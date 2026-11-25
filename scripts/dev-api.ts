import { resolve } from 'node:path'

const root = resolve(import.meta.dir, '..')
const generated = Bun.spawnSync(['bun', 'run', 'generate'], { cwd: root, stdout: 'inherit', stderr: 'inherit' })
if (generated.exitCode !== 0) process.exit(generated.exitCode)
// Development refreshes the client when Bun restarts after an API schema change.
await import('../packages/api/server.ts')
