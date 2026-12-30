import type { Metadata } from "next";
import { ProfileForm, SensitiveForm } from "@/components/profile-form";
import { PageHead } from "@/components/ui";
import { completeness, getProfile, getSensitive } from "@/lib/server/profile";
import { listCourses } from "@/lib/server/queries";
import { requireUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "My profile" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireUser("/profile"), [p, s, courses, q] = await Promise.all([getProfile(u.id), getSensitive(u.id), listCourses(), searchParams]);
  const c = completeness(p), { userId: _u, updatedAt: _t, ...initial } = p;
  return <><PageHead eyebrow="My profile" title={q.welcome ? `Welcome, ${u.name}` : "About you"}><p className="lead">Fill in what you can. Nothing here is required, and you can change it whenever you like.</p></PageHead>
    <div className="split"><div className="stack-lg"><ProfileForm initial={initial} courses={courses.map((x) => ({ slug: x.slug, label: `${x.award} ${x.name}` }))} />
      <section className="stack" id="eligibility" style={{ scrollMarginTop: 120 }}><h2>Optional details for scholarships</h2><p>Some scholarships depend on community, income or gender. Share these only if you want us to compare you with those rules. They are encrypted before they are stored.</p><SensitiveForm initial={s.data} stored={s.stored} share={s.shareWithAi} /></section></div>
      <aside className="box sticky"><h2 className="h3">{c.percent}% complete</h2><div className="meter" role="img" aria-label={`${c.percent}% complete`}><i style={{ width: `${c.percent}%` }} /></div>{c.missing.length > 0 && <p className="small">Still to add: {c.missing.join(", ")}.</p>}</aside></div></>;
}
