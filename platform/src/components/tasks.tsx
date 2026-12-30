"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { X } from "lucide-react";
import { Field, Status, post, send, useSubmit } from "./client";
export type Task = { id: number; title: string; href: string | null; due: string | null; late: boolean; done: boolean };
export function Tasks({ items }: { items: Task[] }) {
  const s = useSubmit(), add = useSubmit(), router = useRouter(), form = useRef<HTMLFormElement>(null);
  return <div className="stack">{items.length > 0 && <ul className="list">{items.map((t) => <li key={t.id} className="row between" style={{ flexWrap: "nowrap", padding: "12px 0" }}><label className="check"><input type="checkbox" checked={t.done} disabled={s.busy} onChange={(e) => s.run(async () => { await send("PATCH", `/api/tasks/${t.id}`, { done: e.target.checked }); router.refresh(); })} /><span style={t.done ? { textDecoration: "line-through", color: "var(--grey)" } : undefined}>{t.title}{t.due && <span className={`tag ${t.late ? "bad" : ""}`} style={{ marginLeft: 8 }}>{t.late ? "Was due" : "By"} {t.due}</span>}</span></label><span className="row" style={{ flexWrap: "nowrap" }}>{t.href && <Link className="small" href={t.href}>Open</Link>}<button className="bar-btn" aria-label={`Delete: ${t.title}`} onClick={() => s.run(async () => { await send("DELETE", `/api/tasks/${t.id}`); router.refresh(); })}><X /></button></span></li>)}</ul>}
    <Status error={s.error} /><form ref={form} className="form box" method="post" noValidate onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); add.run(async () => { await post("/api/tasks", { title: d.get("title"), dueOn: d.get("dueOn") }); form.current?.reset(); router.refresh(); }); }}><div className="form-row"><Field label="Add your own step" error={add.fields.title}>{(p) => <input {...p} className="input" name="title" maxLength={160} placeholder="Visit a college open day" />}</Field><Field label="By when (optional)" error={add.fields.dueOn}>{(p) => <input {...p} className="input" type="date" name="dueOn" />}</Field></div><Status error={add.error} /><div><button className="btn sm" disabled={add.busy}>Add step</button></div></form></div>;
}
export function AddTask({ title, href, dueOn }: { title: string; href: string; dueOn?: string }) {
  const s = useSubmit(), router = useRouter();
  return s.ok ? <span className="tag good" role="status">{s.ok}</span> : <><button className="btn ghost sm" disabled={s.busy} onClick={() => s.run(async () => { await post("/api/tasks", { title, href, dueOn }); router.refresh(); return "Added to your steps"; })}>Add to my steps</button>{s.error && <span className="err">{s.error}</span>}</>;
}
