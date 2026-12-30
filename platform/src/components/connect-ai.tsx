"use client";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Field, Status, send, useSubmit } from "./client";
export function ConnectAi({ source }: { source: "off" | "saved" | "server" | "none" }) {
  const save = useSubmit(), test = useSubmit(), drop = useSubmit(), router = useRouter(), f = useRef<HTMLFormElement>(null), has = source === "saved" || source === "server";
  const check = () => test.run(async () => { const r = await send<{ ok: boolean; message: string }>("POST", "/api/admin/ai", {}); if (!r.ok) throw new Error(r.message); return r.message; });
  if (source === "off") return null;
  return <div className="stack">{has && <div className="row"><button className="btn" disabled={test.busy} onClick={check}>{test.busy ? "Asking Claude" : "Send a test"}</button>{source === "saved" && <button className="btn ghost" disabled={drop.busy} onClick={() => drop.run(async () => { await send("DELETE", "/api/admin/ai"); router.refresh(); return "The key has been removed."; })}>Remove the key</button>}</div>}<Status error={test.error || drop.error} ok={test.ok || drop.ok} />
    <form ref={f} className="form box" method="post" noValidate autoComplete="off" onSubmit={(e) => { e.preventDefault(); const key = new FormData(e.currentTarget).get("key"); save.run(async () => { const r = await send<{ message: string }>("PUT", "/api/admin/ai", { key }); f.current?.reset(); router.refresh(); return `Saved. ${r.message}`; }); }}><Field label={source === "saved" ? "Replace the key" : "Anthropic API key"} hint="Starts with sk-ant-" error={save.fields.key}>{(p) => <input {...p} className="input" name="key" type="password" autoComplete="off" spellCheck={false} />}</Field><Status error={save.error} ok={save.ok} /><div><button className="btn" disabled={save.busy}>{save.busy ? "Testing the key" : "Test and save"}</button></div></form></div>;
}
