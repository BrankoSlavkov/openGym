import { defineConfig } from 'orval'
import { resolve } from 'node:path'

const output = process.env.OPENGYM_GENERATED_DIR || './src/generated'
const input = { target: process.env.OPENGYM_OPENAPI_SPEC || '../api/openapi.json' }
const transport = {
  mutator: { path: './src/lib/api-client.ts', name: 'apiClient' },
  fetch: { includeHttpResponseReturnType: false },
}

export default defineConfig({
  openGymFetch: {
    input,
    output: {
      target: resolve(output, 'fetch.ts'),
      schemas: resolve(output, 'models'),
      client: 'fetch',
      clean: false,
      urlEncodeParameters: true,
      override: transport,
    },
  },
})
