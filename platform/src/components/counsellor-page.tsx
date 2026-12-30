import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { conversations, messages } from "@/db/schema";
import { aiReady } from "@/lib/server/ai-client";
import { aboutStudent } from "@/lib/server/about";
import { requireUser } from "@/lib/server/session";
import { Chat } from "./chat";
import { Consent } from "./guide";
import { DeleteButton } from "./result-actions";
import { PageHead } from "./ui";
export async function CounsellorPage({ id }: { id: number | null }) {
  const u = await requireUser(id ? `/counsellor/${id}` : "/counsellor"), db = await getDb(), ai = await aiReady(), consent = !!u.aiConsentAt;
  const list = await db.select().from(conversations).where(eq(conversations.userId, u.id)).orderBy(desc(conversations.updatedAt)).limit(40);
  const [conv] = id ? await db.select().from(conversations).where(and(eq(conversations.id, id), eq(conversations.userId, u.id))) : []; if (id && !conv) notFound();
  const msgs = conv ? await db.select().from(messages).where(eq(messages.conversationId, conv.id)).orderBy(asc(messages.id)).limit(400) : [];
  return <><PageHead eyebrow="Help" title="Ask a question"><p className="lead">Stuck on something? Ask here. To find out what suits you, start with the <Link href="/assessment">career assessment</Link>.</p></PageHead><div className="stack">{!ai ? <p className="notice"><strong>AI answers are not switched on for this website yet.</strong> Until an administrator connects the AI service, your answers come from our records and your profile.</p> : !consent && <Consent />}
    <div className="chat"><aside className="chat-side stack"><Link className="btn ghost" href="/counsellor">New question</Link>{list.length > 0 && <nav className="conv" aria-label="Past questions">{list.map((c) => <Link key={c.id} href={`/counsellor/${c.id}`} aria-current={c.id === id ? "page" : undefined}>{c.title}</Link>)}</nav>}{conv && <div><DeleteButton url={`/api/counsellor/conversations/${conv.id}`} to="/counsellor" label="Delete this" ask="Delete this conversation for good?" /></div>}</aside>
      <Chat key={id ?? "new"} id={id} initial={msgs.map(({ id, role, content, mode, citations }) => ({ id, role, content, mode, citations }))} ai={ai} consent={consent} fromAssessment={!!conv?.assessmentId} ideas={conv?.assessmentId || u.role !== "student" ? undefined : (await aboutStudent(u.id)).ideas} /></div></div></>;
}
