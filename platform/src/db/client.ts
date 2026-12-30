import path from "node:path";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";

export type Db = PgliteDatabase<typeof schema>;
type Handle = { db: Db; close: () => Promise<void>; migrate: () => Promise<void> };
const store = globalThis as unknown as { __disoviaDb?: Promise<Handle>; __disoviaReady?: { version: string; done: Promise<void> } };
/** Change this with every new migration or data file, so a development server that is already running updates its database too. */
const VERSION = "2026-12-30-trusts";

async function connect(): Promise<Handle> {
  const url = process.env.DATABASE_URL;
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  if (url) {
    const [{ default: postgres }, { drizzle }, { migrate }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js"), import("drizzle-orm/postgres-js/migrator")]);
    const sql = postgres(url, { max: Number(process.env.DATABASE_POOL ?? 10) });
    const db = drizzle(sql, { schema });
    // Both drivers expose the same query builder; the rest of the app only uses that shared part.
    return { db: db as unknown as Db, close: () => sql.end(), migrate: () => migrate(db, { migrationsFolder }) };
  }
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([import("@electric-sql/pglite"), import("drizzle-orm/pglite"), import("drizzle-orm/pglite/migrator")]);
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pg");
  if (dir !== "memory://") (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const client = await PGlite.create(dir);
  const db = drizzle(client, { schema });
  return { db, close: () => client.close(), migrate: () => migrate(db, { migrationsFolder }) };
}

export function handle(): Promise<Handle> {
  if (!store.__disoviaDb) {
    store.__disoviaDb = connect();
    store.__disoviaDb.catch(() => { store.__disoviaDb = undefined; });
  }
  return store.__disoviaDb;
}
/** The embedded database brings itself up to date: new tables and official records are added, and nothing that exists is changed. A hosted database is updated with `npm run db:setup`. */
async function prepare() {
  if (process.env.DATABASE_URL || process.env.PGLITE_DIR === "memory://") return;
  const h = await handle(), [{ seed }, { addStreams }, { addApply }, { addGuides, addTrusts }] = await Promise.all([import("./seed"), import("./streams"), import("./apply"), import("./guides")]);
  await h.migrate();
  const a = await seed(h.db), b = await addStreams(h.db), c = await addApply(h.db), d = await addGuides(h.db), e = await addTrusts(h.db);
  if (a || b || c || d || e) console.log("Database updated: new tables and official records were added.");
}
export async function getDb(): Promise<Db> {
  if (store.__disoviaReady?.version !== VERSION) {
    const done = prepare(); store.__disoviaReady = { version: VERSION, done };
    done.catch(() => { store.__disoviaReady = undefined; });
  }
  await store.__disoviaReady!.done;
  return (await handle()).db;
}
