import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    globals: false,
    environment: 'node',
    pool: 'forks',
    isolate: true,
    reporters: ['default']
  }
})
