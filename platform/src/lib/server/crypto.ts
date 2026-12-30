import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const N = 32768, R = 8, P = 1;
const derive = (pw: string, salt: Buffer, n = N, r = R, p = P) => new Promise<Buffer>((ok, bad) => scrypt(pw.normalize("NFKC"), salt, 64, { N: n, r, p, maxmem: 256 * n * r }, (e, k) => e ? bad(e) : ok(k)));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${(await derive(pw, salt)).toString("base64")}`;
}
export async function verifyPassword(pw: string, stored: string) {
  const [, n, r, p, salt, hash] = stored.split("$");
  if (!hash) return false;
  const want = Buffer.from(hash, "base64");
  const got = await derive(pw, Buffer.from(salt, "base64"), +n, +r, +p);
  return want.length === got.length && timingSafeEqual(want, got);
}
let dummy: Promise<string> | undefined;
/** Spend the same time when the account does not exist, so response time does not reveal who has registered. */
export const burnPassword = async (pw: string) => { await verifyPassword(pw, await (dummy ??= hashPassword("no-such-account"))); return false; };

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

let cachedKey: Buffer | undefined;
function encryptionKey(): Buffer {
  if (cachedKey) return cachedKey;
  const env = process.env.DATA_ENCRYPTION_KEY;
  if (env) {
    const k = Buffer.from(env, "base64");
    if (k.length !== 32) throw new Error("DATA_ENCRYPTION_KEY must be 32 bytes, base64 encoded");
    return (cachedKey = k);
  }
  // A shared or hosted database must have its own key; the embedded local database gets a generated one.
  if (process.env.DATABASE_URL) throw new Error("DATA_ENCRYPTION_KEY is required when DATABASE_URL is set");
  const file = path.join(process.cwd(), ".data", "local-encryption-key");
  if (!fs.existsSync(file)) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, randomBytes(32).toString("base64"), { mode: 0o600 }); }
  return (cachedKey = Buffer.from(fs.readFileSync(file, "utf8"), "base64"));
}

/** `context` ties the ciphertext to one user, so a row copied to another account cannot be decrypted. */
export function encryptJson(value: unknown, context: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  c.setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), body.toString("base64")].join(".");
}
export function decryptJson<T>(payload: string, context: string): T {
  const [v, iv, tag, body] = payload.split(".");
  if (v !== "v1") throw new Error("Unknown encrypted format");
  const d = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64"));
  d.setAAD(Buffer.from(context));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(body, "base64")), d.final()]).toString("utf8")) as T;
}
