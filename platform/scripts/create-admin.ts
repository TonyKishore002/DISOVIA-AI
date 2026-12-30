import "./env";
import { createInterface } from "node:readline/promises";
import { sql } from "drizzle-orm";
import { getDb, handle } from "../src/db/client";
import { users } from "../src/db/schema";
import { hashPassword } from "../src/lib/server/crypto";

// Interactive on purpose: the password is never put in shell history or a file. ADMIN_* variables exist for automated installs.
const rl = createInterface({ input: process.stdin, output: process.stdout });
const email = (process.env.ADMIN_EMAIL ?? await rl.question("Admin email: ")).trim().toLowerCase();
const name = (process.env.ADMIN_NAME ?? await rl.question("Name shown to other admins: ")).trim();
const password = process.env.ADMIN_PASSWORD ?? await rl.question("Password (12+ characters, visible while you type): ");
rl.close();
if (!/^\S+@\S+\.\S+$/.test(email) || !name || password.length < 12) { console.error("Need a valid email, a name and a password of at least 12 characters."); process.exit(1); }
await getDb(); // also prepares a new embedded database
const h = await handle();
const passwordHash = await hashPassword(password);
const [old] = await h.db.select().from(users).where(sql`lower(${users.email}) = ${email}`);
if (old) await h.db.update(users).set({ role: "admin", passwordHash, status: "active" }).where(sql`${users.id} = ${old.id}`);
else await h.db.insert(users).values({ email, name, passwordHash, role: "admin" });
await h.close();
console.log(old ? "That account is now an administrator with the new password." : "Administrator created. Sign in at /login.");
