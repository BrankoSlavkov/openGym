// @vitest-environment node

/* The worker leaves the API alone under a subpath too (#238). Its "never cache auth/data" guard
 * used to match '/api/' at the site root only, so under /myGym/ every GET of the data and of its
 * revision went through the network-first branch: each good answer was cached, and with no
 * network the page was handed the cached, older document as a 200. The store took that for the
 * server's answer — a rev check cleared the offline banner and a pull adopted the old copy.
 * src/sw.ts is evaluated as-is against a minimal worker environment. */
import { compileWorker } from "../../scripts/compile-worker.ts";
import { describe, expect, it } from "vite-plus/test";

const SW = await compileWorker();

interface TestRequest {
  url: string;
  method: string;
  mode: string;
}
interface TestFetchEvent {
  request: TestRequest;
  respondWith: (response: Promise<Response>) => void;
}

function worker(scriptUrl: string) {
  let onFetch: ((event: TestFetchEvent) => void) | undefined;
  const store = new Map<string, Response>();
  const cacheKey = (request: string | TestRequest) =>
    typeof request === "string" ? request : request.url;
  const cache = {
    put: async (req: string | TestRequest, res: Response) => {
      store.set(cacheKey(req), res);
    },
    match: async (req: string | TestRequest) => store.get(cacheKey(req)),
    add: async () => {},
  };
  const net: { up: boolean; body: unknown } = { up: true, body: null };
  const env = {
    self: {
      addEventListener: (t: string, f: (event: TestFetchEvent) => void) => {
        if (t === "fetch") onFetch = f;
      },
      skipWaiting: () => {},
      clients: { claim: () => {} },
      registration: {},
    },
    caches: {
      open: async () => cache,
      keys: async () => [],
      delete: async () => true,
      match: cache.match,
    },
    location: new URL(scriptUrl),
    fetch: async () => {
      if (!net.up) throw new TypeError("Failed to fetch");
      return Response.json(net.body);
    },
    net,
    store,
  };
  // oxlint-disable-next-line typescript/no-implied-eval -- The fixture executes the compiled browser script in an isolated test environment.
  new Function("self", "caches", "fetch", "location", SW)(
    env.self,
    env.caches,
    env.fetch,
    env.location,
  );
  const get = async (url: string) => {
    const pending: { response?: Promise<Response> } = {};
    if (!onFetch) throw new Error("Service worker did not register a fetch handler");
    onFetch({
      request: { url, method: "GET", mode: "cors" },
      respondWith: (p) => {
        pending.response = p;
      },
    });
    if (!pending.response) return { intercepted: false };
    const res = await pending.response;
    await new Promise((r) => setTimeout(r, 5)); // the cache.put runs after the response is handed over
    return { intercepted: true, res };
  };
  return { ...env, get };
}

describe("the service worker and the API", () => {
  it("leaves the API alone at the site root", async () => {
    const env = worker("https://gym.example.com/sw.js");
    expect((await env.get("https://gym.example.com/api/data")).intercepted).toBe(false);
    expect((await env.get("https://gym.example.com/api/data/rev")).intercepted).toBe(false);
  });

  it("leaves the API alone under a subpath, so an old document is never replayed offline", async () => {
    const env = worker("https://example.com/myGym/sw.js");
    env.net.body = { state: { workouts: [{ id: "w1" }] }, rev: 5 };
    expect((await env.get("https://example.com/myGym/api/data")).intercepted).toBe(false);
    expect((await env.get("https://example.com/myGym/api/data/rev")).intercepted).toBe(false);
    expect(env.store.size).toBe(0);
  });

  it("still serves the app itself from the cache under that subpath", async () => {
    const env = worker("https://example.com/myGym/sw.js");
    env.net.body = { app: true };
    expect((await env.get("https://example.com/myGym/manifest.json")).intercepted).toBe(true);
    env.net.up = false;
    const offline = await env.get("https://example.com/myGym/manifest.json");
    expect(offline.res?.status).toBe(200);
    expect(await offline.res?.json()).toEqual({ app: true });
  });
});
