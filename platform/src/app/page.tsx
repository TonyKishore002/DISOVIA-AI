import Image from "next/image";
import Link from "next/link";
import { Hero } from "@/components/hero";
import { Art } from "@/components/icons";
import { Newsletter } from "@/components/newsletter";
import { Reveal, Slider, Stat } from "@/components/client";
import { Eyebrow, Footer } from "@/components/ui";
import { Ticker, type Tick } from "@/components/ticker";
import { fmtDate, todayIST } from "@/lib/constants";
import { examStatus, scholarshipStatus } from "@/lib/dates";
import { landingStats, listExams, listScholarships } from "@/lib/server/queries";

const STEPS = [
  { href: "/assessment", art: Art.person, title: "Know yourself", text: "Pick the work you can picture yourself doing. Our AI reads your answers and writes your career report." },
  { href: "/careers", art: Art.compass, title: "Find careers that fit", text: "See why each career suits you, what may be hard, and what a working day is like." },
  { href: "/courses", art: Art.book, title: "Choose your course", text: "Compare engineering, medical, and arts and science degrees, and who can apply." },
  { href: "/colleges", art: Art.campus, title: "Shortlist colleges", text: "Search official records, compare side by side, then plan your exams and scholarships." },
];
const PROMISES = [
  ["Your marks are only part of the picture. We never recommend a career from marks alone.", "How the assessment works", "Interests, subjects, strengths and preferences"],
  ["AI explains what your answers mean for you. The facts about colleges and courses come from official records.", "How we use AI", "Guidance from AI, facts from sources"],
  ["If we cannot confirm something, we say “Information unavailable”. We do not guess.", "How we handle facts", "Every key fact links to its source"],
  ["Being eligible is not the same as getting a seat. We always show the two separately.", "How we show colleges", "Eligibility from official rules"],
  ["Student reviews appear here only when a real, signed-in student writes one and a person has checked it.", "How we handle reviews", "No invented testimonials"],
];

export default async function Home() {
  const [s, exams, money] = await Promise.all([landingStats(), listExams(), listScholarships()]), today = todayIST();
  const ticks: Tick[] = [...exams.flatMap((e) => { const x = examStatus(e.events, today); return x.next ? [{ href: `/exams/${e.slug}`, tag: x.status === "apply" ? "Open now" : "Coming up", tone: x.status === "apply" ? "good" : "blue", name: e.name.match(/\(([A-Z]{4,})\)/)?.[1] ?? e.name, when: `${x.next.label}: ${fmtDate(x.status === "apply" ? x.next.end : x.next.start)}` }] : []; }),
    ...money.flatMap((m) => { const w = scholarshipStatus(m, today); return m.kind !== "loan" && (w.status === "open" || w.status === "closing") ? [{ href: `/scholarships/${m.slug}`, tag: w.status === "closing" ? "Closing soon" : "Open now", tone: w.status === "closing" ? "warn" : "good", name: m.name, when: `Last date ${fmtDate(m.closesOn)}` }] : []; }).slice(0, 12)];
  return <>
    <Hero />
    <Ticker items={ticks} />
    <section className="section wrap"><div className="features"><Eyebrow>Your path in four steps</Eyebrow>
      <Slider count={STEPS.length} head={<Reveal as="h2">From “I am not sure” to a clear plan</Reveal>}>{STEPS.map((f, i) => <Link key={f.href} href={f.href} className="feature"><f.art /><div><p className="step-no">Step {i + 1}</p><h3>{f.title}</h3><p>{f.text}</p></div></Link>)}</Slider></div></section>
    <section className="band on-yellow section"><div className="wrap band-grid"><div className="band-copy"><Eyebrow>Our difference</Eyebrow><Reveal as="h2">Guided by AI, built on official records</Reveal><p className="lead">College and course details come from Tamil Nadu’s education departments, the state medical university, AICTE, Anna University and NIRF.</p><p><Link className="link" href="/sources">See every source</Link></p></div>
      <div><Stat order={0} value={s.colleges} label="Engineering, medical, and arts and science colleges" /><Stat order={1} value={s.programmes} label="Undergraduate programmes in official lists" /><Stat order={2} value={s.courses} label="Degrees explained in simple words" /></div></div></section>
    <section className="section wrap" style={{ overflow: "clip" }}>
      {s.quotes.length ? <Slider count={s.quotes.length} head={<div className="stack" style={{ gap: 40 }}><Eyebrow>Student reviews</Eyebrow><Reveal as="h2">What students say</Reveal></div>}>{s.quotes.map((q) => <article className="quote" key={q.id}><p>{q.body.length > 240 ? q.body.slice(0, 237).trimEnd() + "…" : q.body}</p><footer><span className="strong">{q.relation}</span><Link href={`/colleges/${q.slug}`}>{q.college}</Link></footer></article>)}</Slider>
        : <Slider count={PROMISES.length} head={<div className="stack" style={{ gap: 40 }}><Eyebrow>Our promises</Eyebrow><Reveal as="h2">What you can expect from us</Reveal></div>}>{PROMISES.map(([t, a, b]) => <article className="quote" key={a}><p>{t}</p><footer><span className="strong">{a}</span><span>{b}</span></footer></article>)}</Slider>}
    </section>
    <section className="wrap" style={{ paddingBottom: "var(--section)" }}><div className="news"><div className="news-img" style={{ position: "relative" }}><Image src="/images/GZLDAMHFU4.jpg" alt="" fill sizes="(max-width: 800px) 100vw, 40vw" /></div><div className="stack-lg"><div className="stack"><Eyebrow>Updates</Eyebrow><div style={{ height: 20 }} /><Reveal as="h2">Stay informed</Reveal><p className="lead">Join the list for entrance exam dates and scholarship deadlines. Emails have not started yet; you will be among the first to get them.</p></div><hr /><Newsletter /></div></div></section>
    <section className="cta on-dark"><div className="cta-img"><Image src="/images/7FLAARLMPI.jpg" alt="" width={960} height={640} sizes="100vw" /></div><div className="cta-copy"><Reveal as="h2">Ready to find your direction?</Reveal><p>Start with what you enjoy. In about three minutes you will have careers to explore, the reasons they came up, and a next step.</p><div className="row" style={{ justifyContent: "center", gap: 16 }}><Link className="btn yellow" href="/assessment">Start my career assessment</Link><Link className="btn yellow" href="/careers">Browse careers</Link></div></div><Footer /></section>
  </>;
}
