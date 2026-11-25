import { describe, test, expect } from "vite-plus/test";
import { idbBackend } from "./media-store-idb.ts";
import type { MediaRecord } from "./media-store.ts";

type Row = { hash: string; data?: ArrayBuffer; blob?: unknown; [k: string]: unknown };
type Handler = (() => void) | null;
interface FakeReq {
  onsuccess: Handler;
  onerror: Handler;
  result: unknown;
}
interface FakeTx {
  oncomplete: Handler;
  onerror: Handler;
  onabort: Handler;
  pending: number;
  objectStore?: () => unknown;
}

/* Just enough IndexedDB for the backend: one database, one object store keyed by `hash`, requests
   that answer on the next tick and transactions that complete after their last request. Values
   are kept as they are put, so a test can plant a record in the old `blob` shape. */
function fakeIdb() {
  const rows = new Map<string, Row>();
  // oxlint-disable-next-line typescript/no-implied-eval -- The fixture executes the compiled browser script in an isolated test environment.
  const later = (fn: () => void) => setTimeout(fn, 0);
  const request = (run: () => unknown) => {
    const r: FakeReq = { onsuccess: null, onerror: null, result: undefined };
    later(() => {
      r.result = run();
      r.onsuccess?.();
    });
    return r;
  };
  const db = {
    objectStoreNames: { contains: () => true },
    onversionchange: null,
    close(this: void) {},
    transaction(this: void) {
      const t: FakeTx = { oncomplete: null, onerror: null, onabort: null, pending: 0 };
      const settle = () => {
        if (--t.pending === 0) later(() => t.oncomplete?.());
      };
      const track = (run: () => unknown) => {
        t.pending++;
        return request(() => {
          const v = run();
          later(settle);
          return v;
        });
      };
      t.objectStore = () => ({
        put: (v: Row) =>
          track(() => {
            rows.set(v.hash, v);
          }),
        get: (k: string) => track(() => rows.get(k)),
        delete: (k: string) =>
          track(() => {
            rows.delete(k);
          }),
        openCursor: () => {
          const list = [...rows.values()];
          const r: FakeReq = { onsuccess: null, onerror: null, result: null };
          let i = 0;
          const step = () =>
            later(() => {
              r.result =
                i < list.length
                  ? {
                      value: list[i],
                      continue: () => {
                        i++;
                        step();
                      },
                    }
                  : null;
              r.onsuccess?.();
            });
          step();
          return r;
        },
      });
      return t;
    },
  };
  return {
    rows,
    open(this: void) {
      const r = {
        onsuccess: null as Handler,
        onerror: null,
        onupgradeneeded: null,
        onblocked: null,
        result: db,
      };
      later(() => r.onsuccess?.());
      return r;
    },
  };
}
// The fake covers only what the backend calls: a partial IDBFactory.
const asIdb = (f: ReturnType<typeof fakeIdb>) => f as unknown as IDBFactory;

const bytesOf = async (blob: Blob | null) => {
  if (!blob) throw new Error("no blob");
  return Array.from(new Uint8Array(await blob.arrayBuffer()));
};

describe("the IndexedDB media backend", () => {
  test("keeps the bytes as an ArrayBuffer, never the Blob, and hands back a readable Blob", async () => {
    const idb = fakeIdb();
    const be = idbBackend({ idb: asIdb(idb) });
    expect(await be.open()).toBe(true);
    await be.put(
      { hash: "h1", mime: "video/quicktime", size: 3 } as MediaRecord,
      new Blob([new Uint8Array([1, 2, 3])]),
    );
    const row = idb.rows.get("h1");
    expect(row?.blob).toBeUndefined();
    expect(row?.data).toBeInstanceOf(ArrayBuffer);
    const back = await be.getBlob("h1");
    expect(back?.type).toBe("video/quicktime");
    expect(await bytesOf(back)).toEqual([1, 2, 3]);
    expect(await be.all()).toEqual([{ hash: "h1", mime: "video/quicktime", size: 3 }]);
  });

  test("an old record whose Blob WebKit can no longer read counts as missing", async () => {
    const idb = fakeIdb();
    const be = idbBackend({ idb: asIdb(idb) });
    await be.open();
    const dead = {
      size: 37535282,
      type: "video/quicktime",
      arrayBuffer: () => Promise.reject(new Error("WebKitBlobResource error 1")),
    };
    idb.rows.set("h2", { hash: "h2", mime: "video/quicktime", size: 37535282, blob: dead });
    expect(await be.getBlob("h2")).toBeNull();
  });

  test("an old record that reads short counts as missing", async () => {
    const idb = fakeIdb();
    const be = idbBackend({ idb: asIdb(idb) });
    await be.open();
    idb.rows.set("h3", {
      hash: "h3",
      mime: "image/webp",
      size: 10,
      blob: new Blob([new Uint8Array([9])]),
    });
    expect(await be.getBlob("h3")).toBeNull();
  });

  test("an old readable record is read once and rewritten as data", async () => {
    const idb = fakeIdb();
    const be = idbBackend({ idb: asIdb(idb) });
    await be.open();
    idb.rows.set("h4", {
      hash: "h4",
      mime: "image/webp",
      size: 2,
      blob: new Blob([new Uint8Array([7, 8])]),
    });
    expect(await bytesOf(await be.getBlob("h4"))).toEqual([7, 8]);
    const row = idb.rows.get("h4");
    expect(row?.blob).toBeUndefined();
    expect(row?.data).toBeInstanceOf(ArrayBuffer);
    expect(await bytesOf(await be.getBlob("h4"))).toEqual([7, 8]);
  });
});
