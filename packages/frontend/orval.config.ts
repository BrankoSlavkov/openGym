import { defineConfig } from 'orval'
import { resolve } from 'node:path'

const output = process.env.OPENGYM_GENERATED_DIR || './src/generated'

export default defineConfig({
  openGym: {
    input: { target: process.env.OPENGYM_OPENAPI_SPEC || '../api/openapi.json' },
    output: {
      target: resolve(output, 'api.ts'),
      schemas: resolve(output, 'models'),
      client: 'react-query',
      httpClient: 'fetch',
      clean: false,
      urlEncodeParameters: true,
      override: {
        mutator: { path: './src/lib/api-client.ts', name: 'apiClient' },
        fetch: { includeHttpResponseReturnType: false },
        query: { signal: true },
      },
    },
  },
})
