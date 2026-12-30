import { desc } from "drizzle-orm";
import { Empty } from "@/components/ui";
import { getDb } from "@/db/client";
import { subscribers } from "@/db/schema";
import { fmtDate } from "@/lib/constants";
import { requireAdmin } from "@/lib/server/session";
export default async function Page() {
  await requireAdmin(); const rows = await (await getDb()).select().from(subscribers).orderBy(desc(subscribers.id)).limit(500);
  return <div className="stack"><h1>Newsletter list</h1><p className="notice">No email service is connected, so nothing is sent from here yet. These people asked to hear from you.</p>{rows.length ? <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table><thead><tr><th>Name</th><th>Email</th><th>Interest</th><th>Asked on</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.email}</td><td>{r.interest ?? "–"}</td><td>{fmtDate(r.consentAt)}</td></tr>)}</tbody></table></div> : <Empty title="Nobody has signed up yet" />}</div>;
}
