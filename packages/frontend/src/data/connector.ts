/** @jsxImportSource @solidjs/web */
// The MCP connector's sign-in (api/oauth.js, docs/MCP_REMOTE.md): the request an assistant sent the
// browser here with, and the answer to it (migration-plan.md, C5). The generated client has no
// parameters for these routes, so they go through the same mutator with the id in the address.
import type { TokenScopes } from '../generated/models/index.ts'
import { apiClient } from '../lib/api-client.ts'
import { dataAction, dataQuery } from './session.solid.ts'

export interface ConnectorRequest {
  client: string
  redirectHost: string
  loopback: boolean
  scopes?: TokenScopes | null
}

export const getConnectorRequest = dataQuery('/api/oauth/request', (signal, id: string) =>
  apiClient<ConnectorRequest>('/api/oauth/request?id=' + encodeURIComponent(id), { method: 'GET', signal }),
)

/** Yes (with what it may see and for how long) or no; the server answers where the browser goes next. */
export const answerConnector = dataAction(
  (answer: { id: string; yes: true; scopes: TokenScopes; days: number } | { id: string; yes: false }) =>
    apiClient<{ redirect: string }>(answer.yes ? '/api/oauth/approve' : '/api/oauth/deny', {
      method: 'POST',
      body: JSON.stringify(
        answer.yes ? { id: answer.id, scopes: answer.scopes, days: answer.days } : { id: answer.id },
      ),
    }),
)
