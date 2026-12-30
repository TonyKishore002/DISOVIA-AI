import { desc, eq, sql } from "drizzle-orm";
import { Empty, Pager } from "@/components/ui";
import { getDb } from "@/db/client";
import { auditLogs, users } from "@/db/schema";
import { pageOf } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/session";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const page = pageOf((await searchParams).page), db = await getDb();
  const [[{ n }], rows] = await Promise.all([db.select({ n: sql<number>`count(*)::int` }).from(auditLogs), db.select({ l: auditLogs, name: users.name }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorId)).orderBy(desc(auditLogs.id)).limit(50).offset((page - 1) * 50)]);
  return <div className="stack"><h1>Activity</h1><p className="muted">Everything administrators have changed.</p>{rows.length ? <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table><thead><tr><th>When</th><th>Who</th><th>What</th><th>On</th><th>Details</th></tr></thead><tbody>{rows.map(({ l, name }) => <tr key={l.id}><td style={{ whiteSpace: "nowrap" }}>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(l.createdAt)}</td><td>{name ?? "Deleted account"}</td><td>{l.action}</td><td>{l.target}</td><td className="small" style={{ overflowWrap: "anywhere" }}>{l.detail ? Object.entries(l.detail).filter(([, v]) => v !== null).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`).join("; ") : ""}</td></tr>)}</tbody></table></div> : <Empty title="Nothing yet" />}<Pager page={page} pages={Math.ceil(n / 50)} href={(x) => `/admin/log?page=${x}`} /></div>;
}
