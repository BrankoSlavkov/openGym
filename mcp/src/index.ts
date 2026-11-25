#!/usr/bin/env node
/* openGym MCP server — stdio transport. The LLM client (Claude Desktop, Cursor, …) spawns
   this process locally, talks JSON-RPC over stdin/stdout, tears it down when the session ends.
   Set OPENGYM_URL and OPENGYM_TOKEN to read and write through the live API. Set
   OPENGYM_SOURCE=data and OPENGYM_DATA to browse an explicit legacy JSON snapshot.
   The same tools over HTTPS use http.ts. */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { buildServer } from "./server.ts";
import { init, getUser, withProfile } from "./state.ts";
import { apiConfig, isScoped } from "./api-client.ts";
import { createRemoteProfile } from "./remote.ts";
import { errorInfo } from "./types.ts";
import type { TokenScopes } from "./types.ts";

const env = process.env;
const viaApi = env.OPENGYM_SOURCE !== "data";

let server;
if (viaApi) {
  let remote: ReturnType<typeof createRemoteProfile> | null = null;
  let scopes: TokenScopes | null = null;
  try {
    remote = createRemoteProfile(apiConfig(env));
    const me = await remote.me();
    scopes = isScoped(env.OPENGYM_TOKEN) ? me.scopes : null;
    console.error(
      `[opengym-mcp] serving profile ${me.user.name} (${me.user.id}) through ${apiConfig(env).base}`,
    );
  } catch (e) {
    // Every tool stays listed, so the user sees the reason on the first call after fixing it.
    console.error(`[opengym-mcp] ${errorInfo(e).message}`);
  }
  server = buildServer({
    scopes,
    around: async (fn) => {
      if (!remote) remote = createRemoteProfile(apiConfig(env));
      await remote.refresh();
      return withProfile(remote.snapshot(), fn);
    },
  });
} else {
  // Fail fast on bad config so a misnamed OPENGYM_DATA doesn't silently answer every call with
  // the no-state sentinel. Always register every tool so the LLM sees the full list at
  // handshake, even when state didn't resolve.
  try {
    if (!env.OPENGYM_DATA) throw new Error("Set OPENGYM_DATA to a legacy JSON snapshot directory.");
    init();
    const u = getUser();
    console.error(`[opengym-mcp] serving profile ${u.name} (${u.id})`);
  } catch (e) {
    console.error(`[opengym-mcp] ${errorInfo(e).message}`);
  }
  server = buildServer({ around: fn => {
    if (!env.OPENGYM_DATA) throw new Error("Set OPENGYM_DATA to a legacy JSON snapshot directory.");
    return fn();
  } });
}

const transport = new StdioServerTransport();
await server.connect(transport);
// Process stays alive serving JSON-RPC over stdio until the LLM client disconnects.
