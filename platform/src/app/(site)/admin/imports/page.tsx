import { sql } from "drizzle-orm";
import { CutoffForm } from "@/components/admin";
import { Ext } from "@/components/ui";
import { COMMUNITIES } from "@/lib/constants";
import { sourceOptions, tally } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/session";
export default async function Page() {
  await requireAdmin(); const [sources, n] = await Promise.all([sourceOptions(), tally(sql`select count(*) n from cutoffs`)]);
  return <div className="split"><div className="stack"><h1>Import past closing marks</h1><p>The <Ext href="https://cutoff.tneaonline.org">official TNEA cut-off page</Ext> does not allow automated reading. Copy the figures from it, or ask TNEA for a file, and import them here. Students see them as past figures, never as a prediction.</p><CutoffForm sources={sources} /></div><aside className="box stack"><h2 className="h3">{n} rows held now</h2><p className="small">The first line must be exactly:</p><pre className="small" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>tnea_code,branch,community,year,closing_mark</pre><p className="small">Community is one of {Object.keys(COMMUNITIES).join(", ")}. Marks are out of 200. If any line is wrong, nothing is imported. Importing the same line again replaces the old mark.</p></aside></div>;
}
