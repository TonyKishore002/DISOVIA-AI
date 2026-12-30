"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Accessibility, Search, UserRound } from "lucide-react";
import { Logo } from "./icons";
import { post } from "./client";

type Who = { name: string; role: string } | null;
type Panel = "menu" | "a11y" | "search" | null;
const MAIN = [["/assessment", "Career assessment"], ["/careers", "Careers"], ["/courses", "Courses"], ["/colleges", "Colleges"], ["/apply", "How to apply"], ["/exams", "Entrance exams"], ["/scholarships", "Scholarships"]];
const set = (k: string, v: string) => { document.documentElement.dataset[k] = v; try { localStorage.setItem("a11y-" + k, v); } catch {} };

export function Header({ user }: { user: Who }) {
  const path = usePathname(), router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [away, setAway] = useState(false);
  const [top, setTop] = useState(true);
  const [prefs, setPrefs] = useState({ text: "normal", contrast: "normal", motion: "on" });
  const box = useRef<HTMLElement>(null), opener = useRef<HTMLElement | null>(null);

  useEffect(() => setPanel(null), [path]);
  useEffect(() => {
    let last = scrollY;
    const on = () => { const y = scrollY; setTop(y < 40); if (Math.abs(y - last) > 6) { setAway(y > last && y > 400); last = y; } };
    on(); addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (!panel) return;
    const d = document.documentElement.dataset;
    setPrefs({ text: d.text ?? "normal", contrast: d.contrast ?? "normal", motion: d.motion ?? "on" });
    const first = box.current?.querySelector<HTMLElement>(".panel input, .panel a, .panel button");
    first?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setPanel(null); opener.current?.focus(); } };
    const out = (e: Event) => { if (!box.current?.contains(e.target as Node)) setPanel(null); };
    addEventListener("keydown", key); addEventListener("pointerdown", out); addEventListener("focusin", out);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", out); removeEventListener("focusin", out); };
  }, [panel]);

  const toggle = (p: Panel) => (e: React.MouseEvent<HTMLElement>) => { opener.current = e.currentTarget; setPanel(panel === p ? null : p); };
  const pick = (k: keyof typeof prefs, v: string) => { set(k, v); setPrefs({ ...prefs, [k]: v }); };
  const seg = (k: keyof typeof prefs, label: string, opts: [string, string][]) => <div className="stack-sm"><span className="label" id={"a-" + k}>{label}</span><div className="seg" role="group" aria-labelledby={"a-" + k}>{opts.map(([v, t]) => <button key={v} type="button" aria-pressed={prefs[k] === v} onClick={() => pick(k, v)}>{t}</button>)}</div></div>;
  const cur = (h: string) => (path === h || path.startsWith(h + "/") ? "page" as const : undefined);

  return (
    <header ref={box} className={`header ${panel ? "open" : ""} ${away && !panel ? "away" : ""} ${path !== "/" || !top ? "plain" : ""}`}>
      <div className="bar">
        <button className="bar-btn menu" aria-label="Menu" aria-expanded={panel === "menu"} aria-controls="menu-panel" onClick={toggle("menu")}><span className="burger" aria-hidden="true"><i /><i /></span><span className="txt">Menu</span></button>
        <Link href="/" className="logo" aria-label="Disovia home"><Logo /></Link>
        <div className="bar-right">
          <button className="bar-btn hide-m" aria-label="Accessibility settings" aria-expanded={panel === "a11y"} onClick={toggle("a11y")}><Accessibility /></button>
          <Link className="bar-btn hide-m" href={user ? (user.role === "admin" ? "/admin" : "/dashboard") : "/login"} aria-label={user ? "My dashboard" : "Sign in"}><UserRound /></Link>
          <button className="bar-btn find" aria-expanded={panel === "search"} onClick={toggle("search")} aria-label="Search"><Search /><span className="txt">Search</span></button>
        </div>
      </div>
      {panel === "menu" && <nav className="panel" id="menu-panel" aria-label="Main">
        <div className="menu-grid">
          <div className="menu-big">{MAIN.map(([h, t]) => <Link key={h} href={h} aria-current={cur(h)}>{t}</Link>)}</div>
          <div className="menu-list"><p className="eyebrow">Your stream</p><Link href="/streams/engineering">Engineering</Link><Link href="/streams/medical">Medical</Link><Link href="/streams/arts">Arts and science</Link><Link href="/compare">Compare choices</Link></div>
          <div className="menu-list"><p className="eyebrow">Help and about</p><Link href="/counsellor">Ask a question</Link><Link href="/updates">Live updates</Link><Link href="/sources">Our sources</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/credits">Credits</Link><button onClick={toggle("a11y")}>Accessibility settings</button></div>
          <div className="menu-list"><p className="eyebrow">{user ? user.name : "Your account"}</p>
            {user ? <>{user.role === "admin" && <Link href="/admin">Admin dashboard</Link>}<Link href="/dashboard">My dashboard</Link><Link href="/profile">My profile</Link><Link href="/account">Account and privacy</Link><button onClick={async () => { await post("/api/auth/logout", {}); setPanel(null); router.push("/"); router.refresh(); }}>Sign out</button></> : <><Link href="/register">Create an account</Link><Link href="/login">Sign in</Link></>}
          </div>
        </div>
      </nav>}
      {panel === "search" && <div className="panel"><form className="search-form" role="search" action="/search" onSubmit={(e) => { e.preventDefault(); const q = String(new FormData(e.currentTarget).get("q") ?? "").trim(); if (q) { setPanel(null); router.push("/search?q=" + encodeURIComponent(q)); } }}><label className="sr" htmlFor="site-q">Search careers, courses, colleges, scholarships and exams</label><input id="site-q" className="input" name="q" type="search" placeholder="Try “biotechnology” or “Madurai”" maxLength={80} /><button className="btn">Search</button></form></div>}
      {panel === "a11y" && <div className="panel"><div className="row" style={{ gap: 36, alignItems: "flex-start" }}>{seg("text", "Text size", [["normal", "Normal"], ["large", "Large"], ["larger", "Larger"]])}{seg("contrast", "Contrast", [["normal", "Normal"], ["high", "High"]])}{seg("motion", "Movement", [["on", "On"], ["off", "Off"]])}</div></div>}
    </header>
  );
}
