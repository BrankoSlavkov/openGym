import { fileURLToPath } from 'node:url';
import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import type { StoredState } from '../server-types.ts';
import type { DocumentKind, Documents } from './documents.ts';
import { legacyDocuments, legacyProfiles } from './legacy.ts';
import { documents, imports, profiles } from './schema.ts';

type ProfileInfo = { mtimeMs: number; size: number; revision: number; writeId: string | null };
type Change =
  | { kind: DocumentKind; id: string; data: object | null }
  | { kind: 'profile'; id: string; data: StoredState | null; bytes: number };

const WRITER_LOCK = 1875969905;
const LEGACY_IMPORT = 'data-dir-json-v1';

function profileRow(id: string, data: StoredState, bytes: number) {
  return { id, data, bytes, revision: data._rev || 0, writeId: typeof data._wid === 'string' ? data._wid : null };
}

export async function openStorage(dir: string, url: string) {
  let failure: Error | null = null;
  let serving = false;
  function fail() {
    if (failure) return;
    failure = new Error('PostgreSQL storage is unavailable');
    if (serving) {
      console.error('PostgreSQL storage is unavailable. Restarting to reload committed data.');
      setTimeout(() => process.exit(1), 250).unref();
    }
  }

  // The single connection owns the advisory lock for the lifetime of the API. The API keeps
  // auth/permission snapshots in memory and must never run a second writer for this database.
  const client = postgres(url, {
    max: 1, connect_timeout: 5, idle_timeout: 0, max_lifetime: null,
    onclose: () => { if (serving) fail(); },
    onnotice: () => {},
    connection: { statement_timeout: 15000 },
  });
  const db = drizzle(client);
  try {
    const [connection] = await client<{ locked: boolean; pid: number }[]>`
      select pg_try_advisory_lock(${WRITER_LOCK}) as locked, pg_backend_pid() as pid
    `;
    if (!connection?.locked) throw new Error('Another openGym API already owns this PostgreSQL database.');
    const checkWriter = async (tx: Pick<typeof db, 'execute'>) => {
      const [row] = await tx.execute<{ ok: boolean }>(sql`select pg_backend_pid() = ${connection.pid}
        and current_setting('transaction_read_only') = 'off'
        and pg_try_advisory_xact_lock(${WRITER_LOCK}) as ok`);
      if (!row?.ok || failure) throw new Error('PostgreSQL writer lease lost');
    };

    await migrate(db, { migrationsFolder: fileURLToPath(new URL('./migrations/', import.meta.url)) });
    let importedRecords = 0;
    let importedProfiles = 0;
    const loaded = await db.transaction(async tx => {
      await checkWriter(tx);
      if (!(await tx.select().from(imports).where(eq(imports.name, LEGACY_IMPORT))).length) {
        for (const row of legacyDocuments(dir)) {
          await tx.insert(documents).values(row).onConflictDoNothing();
          importedRecords++;
        }
        for (const row of legacyProfiles(dir)) {
          await tx.insert(profiles).values(profileRow(row.id, row.data as StoredState, row.bytes)).onConflictDoNothing();
          importedProfiles++;
        }
        await tx.insert(imports).values({ name: LEGACY_IMPORT });
      }
      return {
        docs: await tx.select().from(documents),
        profiles: await tx.select({
          id: profiles.id, size: profiles.bytes, revision: profiles.revision, writeId: profiles.writeId,
        }).from(profiles),
      };
    });

    if (importedRecords || importedProfiles) {
      console.log(`Imported ${importedRecords} records and ${importedProfiles} profiles from DATA_DIR into PostgreSQL`);
    }

    const snapshots = new Map<DocumentKind, Map<string, string>>();
    function bucket(kind: DocumentKind) {
      let map = snapshots.get(kind);
      if (!map) snapshots.set(kind, map = new Map());
      return map;
    }
    for (const row of loaded.docs) bucket(row.kind as DocumentKind).set(row.id, JSON.stringify(row.data));

    const info = new Map<string, ProfileInfo>(loaded.profiles.map(({ id, ...row }) => [id, { ...row, mtimeMs: 0 }]));
    let version = 0;
    let batch: Map<string, Change> | null = null;
    let tail: Promise<void> | null = null;

    // Changes from one synchronous operation share a transaction (e.g. deleting a profile
    // also deletes its account, grants and credentials). Batches commit in mutation order.
    function stage(change: Change) {
      if (failure) throw failure;
      if (!batch) {
        const queued = new Map<string, Change>();
        batch = queued;
        const previous = tail;
        const next = Promise.resolve().then(async () => {
          batch = null;
          await previous;
          await db.transaction(async tx => {
            await checkWriter(tx);
            for (const item of queued.values()) {
              if (item.kind === 'profile') {
                const { id, data, bytes } = item;
                if (data === null) await tx.delete(profiles).where(eq(profiles.id, id));
                else {
                  const { id: _, ...values } = profileRow(id, data, bytes);
                  await tx.insert(profiles).values({ id, ...values }).onConflictDoUpdate({ target: profiles.id, set: values });
                }
              } else {
                const { kind, id, data } = item;
                if (data === null) await tx.delete(documents).where(and(eq(documents.kind, kind), eq(documents.id, id)));
                else {
                  await tx.insert(documents).values({ kind, id, data })
                    .onConflictDoUpdate({ target: [documents.kind, documents.id], set: { data } });
                }
              }
            }
          });
        });
        tail = next;
        void next.then(() => { if (tail === next) tail = null; }, fail);
      }
      batch.set(JSON.stringify([change.kind, change.id]), change);
    }

    const docs: Documents = {
      read(kind, id = '') {
        const text = bucket(kind).get(id);
        return text === undefined ? null : JSON.parse(text);
      },
      ids: kind => [...bucket(kind).keys()],
      write(kind, id, value) {
        const text = JSON.stringify(value);
        stage({ kind, id, data: JSON.parse(text) });
        bucket(kind).set(id, text);
      },
      remove(kind, id) {
        if (!bucket(kind).has(id)) return false;
        stage({ kind, id, data: null });
        return bucket(kind).delete(id);
      },
    };

    serving = true;
    return {
      docs,
      healthy: () => failure === null,
      flush() { return failure ? Promise.reject(failure) : tail; },
      async probe() {
        if (failure) return false;
        try { await db.transaction(checkWriter); return true; }
        catch { fail(); return false; }
      },
      profileIds: () => [...info.keys()],
      profileInfo: (id: string) => info.get(id) ?? null,
      async readProfile(id: string) {
        if (failure) throw failure;
        await tail;
        try {
          const [row] = await db.select({ data: profiles.data }).from(profiles).where(eq(profiles.id, id));
          return row?.data ?? null;
        } catch { fail(); throw failure; }
      },
      writeProfile(id: string, text: string) {
        const data: StoredState = JSON.parse(text);
        const size = Buffer.byteLength(text);
        stage({ kind: 'profile', id, data, bytes: size });
        const { revision, writeId } = profileRow(id, data, size);
        info.set(id, { mtimeMs: ++version, size, revision, writeId });
      },
      removeProfile(id: string) {
        stage({ kind: 'profile', id, data: null, bytes: 0 });
        info.delete(id);
      },
    };
  } catch (e) {
    await client.end({ timeout: 1 });
    throw e;
  }
}
