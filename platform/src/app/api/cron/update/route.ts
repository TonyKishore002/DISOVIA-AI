import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { liveOn, runUpdate } from "@/lib/server/live";
export const maxDuration = 300;
export const dynamic = "force-dynamic";
const sum = (s: string) => createHash("sha256").update(s).digest();
/** For a hosting service's scheduler. It exists only when CRON_SECRET is set, and needs that secret as a bearer token. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16 || !liveOn()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!timingSafeEqual(sum(req.headers.get("authorization") ?? ""), sum(`Bearer ${secret}`))) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  try { const r = await runUpdate(); return NextResponse.json(r ?? { busy: true }); } catch (e) { console.error(e); return NextResponse.json({ error: "The update stopped. See the server log." }, { status: 500 }); }
}
