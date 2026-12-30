"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { stillMotion } from "./client";

const SLIDES = [
  { tab: "Career guidance", tabTitle: "Find what suits you", title: "Find the career that fits you", text: "Tell us what you enjoy, what you do well and how you like to work. Our AI builds your career report and guides you to the right course and college.", cta: "Start my career assessment", href: "/assessment", clip: "guidance", pos: "60% 50%", c1: "#ffecae", c2: "#ffcf31" },
  { tab: "Engineering", tabTitle: "Engineering and technology", title: "Engineer what comes next", text: "See what each branch really teaches, the careers it opens, and every approved engineering college in Tamil Nadu.", cta: "Explore engineering", href: "/streams/engineering", clip: "engineering", pos: "60% 50%", c1: "#f8a99a", c2: "#f05334" },
  { tab: "Medical", tabTitle: "Medicine and health sciences", title: "Care for people, for life", text: "Medicine, dentistry, nursing, pharmacy and allied health. Understand NEET, the courses that do not need it, and where you can study.", cta: "Explore medical", href: "/streams/medical", clip: "medical", pos: "60% 50%", c1: "#d5d1e8", c2: "#aba3d0" },
  { tab: "Arts and science", tabTitle: "Arts, science and commerce", title: "Make your subject your future", text: "From physics and psychology to commerce and Tamil literature. Find the degree that grows from the subject you love.", cta: "Explore arts and science", href: "/streams/arts", clip: "arts", pos: "60% 50%", c1: "#a6dbed", c2: "#4bb7db" },
];
const INTRO_MS = 2300;

export function Hero() {
  const [{ at, was }, setSlide] = useState({ at: 0, was: -1 });
  const [auto, setAuto] = useState(false), [paused, setPaused] = useState(false), [picked, setPicked] = useState(false);
  const root = useRef<HTMLElement>(null), tabs = useRef<HTMLDivElement>(null), clips = useRef<(HTMLVideoElement | null)[]>([]);
  const show = useCallback((i: number) => setSlide((s) => { const n = (i + SLIDES.length) % SLIDES.length; return n === s.at ? s : { at: n, was: s.at }; }), []);

  // The slides start turning once the opening sequence has finished.
  useEffect(() => { if (stillMotion()) { setPaused(true); return; } const t = setTimeout(() => setAuto(true), INTRO_MS); return () => clearTimeout(t); }, []);
  // Only the clip on screen plays; the one leaving keeps moving until the cross-fade is over.
  useEffect(() => {
    const now = clips.current[at], old = clips.current[was];
    if (now) { now.muted = true; if (paused) now.pause(); else { if (now.readyState > 0 && was >= 0) now.currentTime = 0; now.play().catch(() => {}); } }
    const ahead = clips.current[(at + 1) % SLIDES.length]; if (ahead && !paused) ahead.preload = "auto";
    if (!old) return; const t = setTimeout(() => old.pause(), 600); return () => clearTimeout(t);
  }, [at, was, paused]);
  useEffect(() => { const f = () => { const v = clips.current[at]; if (document.hidden) v?.pause(); else if (!paused) v?.play().catch(() => {}); }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, [at, paused]);
  useEffect(() => { const row = tabs.current, el = row?.children[at] as HTMLElement | undefined; if (row && el && row.scrollWidth > row.clientWidth) row.scrollTo({ left: el.offsetLeft - row.offsetLeft - 16, behavior: "smooth" }); }, [at]);
  // Picture drifts from 0 to 8% as the hero scrolls away.
  useEffect(() => {
    if (stillMotion()) return;
    let raf = 0; const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const e = root.current; if (e && scrollY < e.offsetHeight + 200) e.style.setProperty("--drift", `${Math.min(1, scrollY / e.offsetHeight) * 8}%`); }); };
    on(); addEventListener("scroll", on, { passive: true }); return () => { cancelAnimationFrame(raf); removeEventListener("scroll", on); };
  }, []);

  const pick = (i: number, focus = false) => { setPicked(true); show(i); if (focus) (tabs.current?.children[(i + SLIDES.length) % SLIDES.length] as HTMLElement)?.focus(); };
  const toggle = () => { if (paused) { setPaused(false); setPicked(false); setAuto(true); } else setPaused(true); };
  return <section ref={root} className={`hero ${paused ? "paused" : ""} ${picked ? "picked" : ""} ${auto ? "auto" : ""}`} aria-roledescription="carousel" aria-label="Career guidance for engineering, medical, and arts and science students">
    <div className="hero-media" aria-hidden="true">{SLIDES.map((s, i) => <div key={s.clip} className={`hero-clip ${i === at ? "on" : i === was ? "was" : ""}`}><div className="zoom">
      {/* eslint-disable-next-line @next/next/no-img-element -- the poster must match the clip exactly */}
      <picture><source media="(max-width: 800px)" srcSet={`/video/${s.clip}-m.jpg`} /><img src={`/video/${s.clip}.jpg`} alt="" loading={i ? "lazy" : "eager"} fetchPriority={i ? "auto" : "high"} style={{ objectPosition: s.pos }} /></picture>
      <video ref={(e) => { clips.current[i] = e; }} muted loop playsInline autoPlay={i === 0} preload={i === 0 ? "auto" : "none"} disablePictureInPicture tabIndex={-1} style={{ objectPosition: s.pos }}><source media="(max-width: 800px)" src={`/video/${s.clip}-m.mp4`} type="video/mp4" /><source src={`/video/${s.clip}.mp4`} type="video/mp4" /></video></div></div>)}</div>
    <div className="hero-shade" aria-hidden="true" />
    {SLIDES.map((s, i) => { const H = i === 0 ? "h1" : "h2"; return <div key={s.tab} id={"slide-" + i} role="tabpanel" aria-labelledby={"tab-" + i} className={`slide-copy ${i === at ? "on" : i === was ? "was" : ""}`}><H className="display">{s.title}</H><p>{s.text}</p><Link className="btn" href={s.href}>{s.cta}</Link></div>; })}
    <button className="pause" aria-label={paused ? "Play the video and slides" : "Pause the video and slides"} onClick={toggle}>{paused ? <Play /> : <Pause />}</button>
    <div className="tabs" role="tablist" aria-label="Slides" ref={tabs} onKeyDown={(e) => { if (e.key === "ArrowRight") pick(at + 1, true); if (e.key === "ArrowLeft") pick(at - 1, true); }}>
      {SLIDES.map((s, i) => <button key={s.tab} id={"tab-" + i} role="tab" aria-selected={i === at} aria-controls={"slide-" + i} tabIndex={i === at ? 0 : -1} className="tab" style={{ "--c1": s.c1, "--c2": s.c2 } as React.CSSProperties} onClick={() => pick(i)}><b>{s.tab}</b><span>{s.tabTitle}</span><i key={i === at ? "run" : "rest"} onAnimationEnd={() => { if (!picked) show(i + 1); }} /></button>)}
    </div>
  </section>;
}
