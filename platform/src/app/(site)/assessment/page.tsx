import type { Metadata } from "next";
import Link from "next/link";
import { AssessmentForm } from "@/components/assessment-form";
import { Consent } from "@/components/guide";
import { PageHead } from "@/components/ui";
import { fmtDate } from "@/lib/constants";
import { getProfile } from "@/lib/server/profile";
import { latestAssessment } from "@/lib/server/recommend";
import { aiState } from "@/lib/server/ai-state";
import { getUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "Career assessment", description: "Find careers that fit your interests, strengths and the way you like to work." };
export default async function Page() {
  const u = await getUser();
  if (!u) return <><PageHead eyebrow="Career assessment" title="Find careers that fit you"><p className="lead">For students choosing engineering, medical, or arts and science. Pick the kinds of work you can picture yourself doing, answer a few short questions, and see the careers behind them. It takes about three minutes. Your marks alone never decide the result.</p><div className="row"><Link className="btn" href="/register?next=/assessment">Create an account to start</Link><Link className="btn ghost" href="/login?next=/assessment">Sign in</Link></div></PageHead>
    <div className="grid cols-3">{[["1. You answer", "Choose real pieces of work you could see yourself doing, then tell us what you do well and how long you would like to study. The last questions are about the careers that came up for you."], ["2. We match, AI explains", "A fixed method, the same for everyone, compares you with the careers in our records. AI then writes your personal career report from your answers."], ["3. You explore", "Open each career, see the courses that lead there, find colleges, and plan your exams. It is a guide for your decision, not a verdict on you."]].map(([t, d]) => <div className="card" key={t}><h2 className="h3">{t}</h2><p className="muted">{d}</p></div>)}</div></>;
  const [p, last, ai] = await Promise.all([getProfile(u.id), latestAssessment(u.id), aiState(u)]);
  const { userId: _u, updatedAt: _t, ...profile } = p;
  return <><PageHead eyebrow="Career assessment" title="Let’s find what fits you"><p className="lead">Three short steps, about three minutes. There are no right answers, so go with your first feeling.</p>{last && <p>You last did this on {fmtDate(last.createdAt)}. <Link href={`/assessment/${last.id}`}>See that result</Link></p>}</PageHead>{ai.ready && !ai.consent && <div style={{ maxWidth: 900, marginBottom: 44 }}><Consent /></div>}<AssessmentForm profile={profile} needSubjects={!p.favouriteSubjects.length} needGroup={!p.stream} aiOn={ai.ready && ai.consent} /></>;
}
