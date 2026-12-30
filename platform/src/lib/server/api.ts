import "server-only";
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { ZodError, type ZodType } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, rateLimits } from "@/db/schema";
import { getUser, type User } from "./session";

export class ApiError extends Error { constructor(public status: number, message: string, public fields?: Record<string, string>) { super(message); } }

type Auth = "public" | "user" | "admin";
type Ctx<A extends Auth, B> = { req: Request; user: A extends "public" ? User | null : User; body: B; params: Record<string, string> };
type Opts<A extends Auth, B> = { auth: A; body?: ZodType<B>; limit?: { name: string; max: number; seconds: number }; maxBytes?: number };

export function clientIp(req: Request) {
  // X-Forwarded-For can be forged, so it is used only behind a proxy the operator has declared.
  return process.env.TRUST_PROXY === "true" ? req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown" : "local";
}

export async function rateLimit(key: string, max: number, seconds: number) {
  const db = await getDb();
  const now = new Date();
  const resetAt = new Date(now.getTime() + seconds * 1000);
  const [r] = await db.insert(rateLimits).values({ key, count: 1, resetAt }).onConflictDoUpdate({
    target: rateLimits.key,
    set: { count: sql`case when ${rateLimits.resetAt} < now() then 1 else ${rateLimits.count} + 1 end`, resetAt: sql`case when ${rateLimits.resetAt} < now() then excluded.reset_at else ${rateLimits.resetAt} end` },
  }).returning();
  if (r.count > max) throw new ApiError(429, `Too many attempts. Please try again in ${Math.max(1, Math.ceil((r.resetAt.getTime() - now.getTime()) / 60000))} minutes.`);
}

function sameOrigin(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("host");
  try { const o = new URL(origin); return o.host === host || origin === process.env.APP_URL; } catch { return false; }
}

export function fail(e: unknown) {
  if (e instanceof ApiError) return NextResponse.json({ error: e.message, fields: e.fields }, { status: e.status });
  if (e instanceof ZodError) {
    const fields = Object.fromEntries(e.issues.map((i) => [i.path.join("."), i.message]));
    return NextResponse.json({ error: "Please check the highlighted fields.", fields }, { status: 400 });
  }
  console.error(e);
  return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
}

/** Every endpoint goes through here: same-origin check, sign-in and role check, rate limit, size limit and validation. */
export function api<A extends Auth, B = undefined>(opts: Opts<A, B>, run: (c: Ctx<A, B>) => Promise<unknown>) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    try {
      if (req.method !== "GET" && !sameOrigin(req)) throw new ApiError(403, "This request came from another site.");
      const user = await getUser();
      if (opts.auth !== "public" && !user) throw new ApiError(401, "Please sign in first.");
      if (opts.auth === "admin" && user!.role !== "admin") throw new ApiError(403, "Only administrators can do this.");
      if (opts.limit) await rateLimit(`${opts.limit.name}:${user ? "u" + user.id : clientIp(req)}`, opts.limit.max, opts.limit.seconds);
      let body = undefined as B;
      if (opts.body) {
        const text = await req.text();
        if (text.length > (opts.maxBytes ?? 100_000)) throw new ApiError(413, "That is too much data to send at once.");
        let json: unknown;
        try { json = JSON.parse(text || "{}"); } catch { throw new ApiError(400, "The request could not be read."); }
        body = opts.body.parse(json);
      }
      const out = await run({ req, user: user as never, body, params: await ctx.params });
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) { return fail(e); }
  };
}

export async function audit(actor: User, action: string, target: string, detail?: Record<string, unknown>) {
  await (await getDb()).insert(auditLogs).values({ actorId: actor.id, action, target, detail: detail ?? null });
}
