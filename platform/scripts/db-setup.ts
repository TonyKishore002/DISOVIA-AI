import "./env";
import { handle } from "../src/db/client";
import { seed } from "../src/db/seed";
import { addStreams } from "../src/db/streams";
import { addApply } from "../src/db/apply";
import { addGuides, addTrusts } from "../src/db/guides";

const h = await handle();
await h.migrate();
const say = (n: object) => Object.entries(n).map(([k, v]) => `${v} ${k}`).join(", ");
const a = await seed(h.db), b = await addStreams(h.db), c = await addApply(h.db), g = await addGuides(h.db), tr = await addTrusts(h.db);
await h.close();
console.log(process.env.DATABASE_URL ? "Database: DATABASE_URL" : `Database: embedded PostgreSQL in ${process.env.PGLITE_DIR ?? "./.data/pg"}`);
if (a) console.log(`Loaded engineering records: ${say(a)}.`);
if (b) console.log(`Added medical, and arts and science records: ${say(b)}.`);
if (c) console.log(`Added ${say(c)}.`);
if (g) console.log(`Added guides: ${say(g)}.`);
if (tr) console.log(`Added ${say(tr)}.`);
if (!a && !b && !c && !g && !tr) console.log("All records are already loaded, so nothing was changed.");
