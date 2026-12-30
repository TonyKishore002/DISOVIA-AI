"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUp, Bookmark, Scale } from "lucide-react";

export class RequestError extends Error { constructor(m: string, public status: number, public fields: Record<string, string> = {}) { super(m); } }
export async function send<T = Record<string, unknown>>(method: string, url: string, body?: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new RequestError("We could not reach the server. Check your connection and try again.", 0); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new RequestError(j.error ?? "Something went wrong. Please try again.", r.status, j.fields);
  return j as T;
}
export const post = <T,>(url: string, body: unknown) => send<T>("POST", url, body);

/** One submit helper for every form: busy state, server field errors and an announced message. */
export function useSubmit() {
  const [state, setState] = useState<{ busy: boolean; error: string; ok: string; fields: Record<string, string> }>({ busy: false, error: "", ok: "", fields: {} });
  const run = async (fn: () => Promise<string | void>) => {
    setState({ busy: true, error: "", ok: "", fields: {} });
    try { const ok = await fn(); setState({ busy: false, error: "", ok: ok ?? "", fields: {} }); return true; }
    catch (e) { const x = e as RequestError; setState({ busy: false, error: x.message, ok: "", fields: x.fields ?? {} }); return false; }
  };
  return { ...state, run };
}
export function Status({ error, ok }: { error?: string; ok?: string }) { return <div role="status" aria-live="polite">{error ? <p className="notice bad">{error}</p> : ok ? <p className="notice good">{ok}</p> : null}</div>; }

type FieldProps = { label: string; hint?: ReactNode; error?: string; children: (p: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode };
export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId(), d = [hint && id + "h", error && id + "e"].filter(Boolean).join(" ") || undefined;
  return <div className="field"><label htmlFor={id}>{label}</label>{children({ id, "aria-describedby": d, "aria-invalid": error ? true : undefined })}{hint && <span className="hint" id={id + "h"}>{hint}</span>}{error && <span className="err" id={id + "e"}>{error}</span>}</div>;
}
type Box = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const changed = (e: Element) => e instanceof HTMLInputElement && (e.type === "checkbox" || e.type === "radio") ? e.checked !== e.defaultChecked && (e.type === "checkbox" || e.checked)
  : e instanceof HTMLSelectElement ? e.selectedIndex !== Math.max(0, [...e.options].findIndex((o) => o.defaultSelected))
  : (e instanceof HTMLInputElement && e.type !== "hidden") || e instanceof HTMLTextAreaElement ? e.value !== e.defaultValue : false;
/**
 * On a slow connection a student can tap and type before the page's scripts are ready. The choice then shows on
 * screen but the form does not know about it. Placed inside a form, this repeats those early changes once it is ready.
 */
export function CatchUp() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const early = ([...(ref.current?.closest("form")?.elements ?? [])] as Box[]).filter(changed).map((e) => [e, e.value] as const);
    if (!early.length) return;
    const t = setTimeout(() => { for (const [e, v] of early) {
      if (!e.isConnected) continue;
      if (e instanceof HTMLInputElement && (e.type === "checkbox" || e.type === "radio")) { const want = !e.defaultChecked; e.checked = !want; e.click(); continue; }
      // React ignores a value it has already seen, so the value is cleared through React and set again behind it.
      const type = e instanceof HTMLSelectElement ? HTMLSelectElement : e instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
      e.value = ""; Object.getOwnPropertyDescriptor(type.prototype, "value")!.set!.call(e, v); e.dispatchEvent(new Event(type === HTMLSelectElement ? "change" : "input", { bubbles: true }));
    } }, 0);
    return () => clearTimeout(t);
  }, []);
  return <i ref={ref} hidden />;
}
export function Chips({ legend, hint, options, value, onChange, max }: { legend: string; hint?: string; options: [string, string][]; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  return <fieldset className="field"><legend style={{ marginBottom: 8 }}>{legend}</legend>{hint && <span className="hint">{hint}</span>}<div className="chips">{options.map(([v, t]) => <label className="chip" key={v}><input type="checkbox" checked={value.includes(v)} disabled={!value.includes(v) && !!max && value.length >= max} onChange={(e) => onChange(e.target.checked ? [...value.filter((x) => x !== v), v] : value.filter((x) => x !== v))} /><span>{t}</span></label>)}</div></fieldset>;
}

/** True when the visitor, or their device, has asked for less movement. */
export const stillMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "off";
/** Waits until an element scrolls into view. "rest" means it was never hidden, so nothing should move. */
function useEnter<T extends HTMLElement>(margin: string) {
  const ref = useRef<T>(null), [state, set] = useState<"rest" | "wait" | "in">("rest");
  useEffect(() => {
    const el = ref.current; if (!el || stillMotion() || el.getBoundingClientRect().top < innerHeight * 0.9) return;
    set("wait");
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set("in"); o.disconnect(); } }, { rootMargin: margin });
    o.observe(el); return () => o.disconnect();
  }, [margin]);
  return [ref, state] as const;
}
/** Headings come into focus: a blurred copy fades out while the sharp text fades in. */
export function Reveal({ children, as: Tag = "div", className = "" }: { children: string; as?: "div" | "h2"; className?: string }) {
  const [ref, state] = useEnter<HTMLElement>("0px 0px -10% 0px");
  return <Tag ref={ref as never} className={`focus-in ${state} ${className}`.trim()}><span className="sharp">{children}</span>{state !== "rest" && <span className="blur" aria-hidden="true">{children}</span>}</Tag>;
}
/** Numbers roll into place like a counter, then the rule below is drawn. */
export function Stat({ value, label, order }: { value: number; label: string; order: number }) {
  const [ref, state] = useEnter<HTMLDivElement>("0px 0px -25% 0px"), text = new Intl.NumberFormat("en-IN").format(value);
  let d = -1;
  return <div ref={ref} className={`stat ${state}`} style={{ "--row": order } as React.CSSProperties}><b><span className="sr">{text}</span><span className="odo" aria-hidden="true">{state === "rest" ? text : [...text].map((c, i) => { if (!/\d/.test(c)) return <span className="still" key={i}>{c}</span>; d++; return <span className="col" key={i}><span className="reel" style={{ "--to": 20 + Number(c), "--d": d } as React.CSSProperties}>{Array.from({ length: 21 + Number(c) }, (_, k) => <span key={k}>{k % 10}</span>)}</span></span>; })}</span></b><span>{label}</span></div>;
}

export function Slider({ head, children, count }: { head: ReactNode; children: ReactNode; count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [p, setP] = useState({ at: 0, size: 1 });
  const read = () => { const e = ref.current; if (e) setP({ at: e.scrollWidth > e.clientWidth + 2 ? e.scrollLeft / (e.scrollWidth - e.clientWidth) : 0, size: Math.min(1, e.clientWidth / e.scrollWidth) }); };
  useEffect(() => { read(); addEventListener("resize", read); return () => removeEventListener("resize", read); }, []);
  const go = (d: number) => ref.current?.scrollBy({ left: d * ((ref.current.firstElementChild?.clientWidth ?? 400) + 20), behavior: "smooth" });
  return <><div className="slider-head">{head}{count > 1 && p.size < 1 && <div className="slider-ctl"><div className="track" aria-hidden="true"><i style={{ width: `${p.size * 100}%`, transform: `translateX(${p.at * (1 / p.size - 1) * 100}%)` }} /></div><button aria-label="Previous" disabled={p.at <= 0.01} onClick={() => go(-1)}><ArrowLeft /></button><button aria-label="Next" disabled={p.at >= 0.99} onClick={() => go(1)}><ArrowRight /></button></div>}</div><div className="slider" ref={ref} onScroll={read} tabIndex={0} role="group" aria-label="Scrollable cards">{children}</div></>;
}

export function SaveButton({ type, id, saved, signedIn, small = true }: { type: string; id: number; saved: boolean; signedIn: boolean; small?: boolean }) {
  const [on, setOn] = useState(saved), [err, setErr] = useState("");
  const router = useRouter(), path = usePathname();
  if (!signedIn) return <Link className={`btn ghost ${small ? "sm" : ""}`} href={`/login?next=${encodeURIComponent(path)}`}><Bookmark />Save</Link>;
  return <><button className={`btn ghost ${small ? "sm" : ""}`} aria-pressed={on} onClick={async () => { const v = !on; setOn(v); setErr(""); try { await post("/api/saved", { type, id, saved: v }); router.refresh(); } catch (e) { setOn(!v); setErr((e as Error).message); } }}><Bookmark fill={on ? "currentColor" : "none"} />{on ? "Saved" : "Save"}</button>{err && <span className="err" role="alert">{err}</span>}</>;
}

/* ---------- compare list, kept in this browser ---------- */
export type CompareType = "career" | "course" | "college";
const EVT = "disovia-compare", MAX = 4;
const readList = (t: CompareType) => { try { return localStorage.getItem("compare-" + t) ?? ""; } catch { return ""; } };
const writeList = (t: CompareType, v: string[]) => { try { localStorage.setItem("compare-" + t, v.join(",")); } catch {} dispatchEvent(new Event(EVT)); };
const sub = (f: () => void) => { addEventListener(EVT, f); addEventListener("storage", f); return () => { removeEventListener(EVT, f); removeEventListener("storage", f); }; };
const useList = (t: CompareType) => useSyncExternalStore(sub, () => readList(t), () => "").split(",").filter(Boolean);
export function CompareButton({ type, slug }: { type: CompareType; slug: string }) {
  const list = useList(type), on = list.includes(slug), full = !on && list.length >= MAX;
  return <button className="btn ghost sm" aria-pressed={on} disabled={full} title={full ? "You can compare up to four" : undefined} onClick={() => writeList(type, on ? list.filter((x) => x !== slug) : [...list, slug])}><Scale />{on ? "Comparing" : "Compare"}</button>;
}
const PLURAL = { career: "careers", course: "courses", college: "colleges" };
export function CompareTray() {
  const path = usePathname();
  const type = path.startsWith("/careers") ? "career" : path.startsWith("/courses") ? "course" : path.startsWith("/colleges") ? "college" : null;
  const list = useList(type ?? "career"), show = !!type && list.length > 0;
  useEffect(() => { document.body.classList.toggle("has-tray", show); }, [show]);
  if (!show || !type) return null;
  return <div className="tray on-dark" role="region" aria-label="Compare list"><span>{list.length} {list.length === 1 ? type : PLURAL[type]} to compare{list.length === 1 ? ". Add one more." : ""}</span><span className="row"><button className="btn ghost sm" onClick={() => writeList(type, [])}>Clear</button>{list.length > 1 && <Link className="btn yellow sm" href={`/compare?type=${type}&items=${list.join(",")}`}>Compare now</Link>}</span></div>;
}
export function RemoveCompare({ type, slug, rest }: { type: CompareType; slug: string; rest: string[] }) {
  const router = useRouter();
  return <button className="link small" onClick={() => { writeList(type, readList(type).split(",").filter((x) => x && x !== slug)); router.replace(`/compare?type=${type}&items=${rest.join(",")}`); }}>Remove</button>;
}
export function BackToTop() {
  const [on, setOn] = useState(false);
  useEffect(() => { const f = () => setOn(scrollY > 900); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  return on ? <button className="to-top" aria-label="Back to top" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}><ArrowUp /></button> : null;
}
/** Filter forms work without JavaScript; with it, changing a select applies straight away. */
export function FilterForm({ children, action }: { children: ReactNode; action: string }) {
  const router = useRouter();
  const go = (f: HTMLFormElement) => { const q = new URLSearchParams(); for (const [k, v] of new FormData(f)) if (v) q.append(k, String(v)); router.push(`${action}${q.size ? "?" + q : ""}`, { scroll: false }); };
  return <form className="filters" action={action} role="search" onSubmit={(e) => { e.preventDefault(); go(e.currentTarget); }} onChange={(e) => { if ((e.target as HTMLElement).tagName === "SELECT") go(e.currentTarget); }}>{children}</form>;
}
