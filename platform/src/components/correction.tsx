"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Field, Status, post, useSubmit } from "./client";
export function Correction({ entityType, entityId, signedIn }: { entityType: string; entityId: number; signedIn: boolean }) {
  const [open, setOpen] = useState(false), s = useSubmit(), path = usePathname();
  if (!signedIn) return <p className="src">Something wrong? <Link href={`/login?next=${path}`}>Sign in to report it</Link>.</p>;
  if (!open) return <button className="btn ghost sm" onClick={() => setOpen(true)}>Report a mistake</button>;
  return <form className="form box" method="post" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, d = Object.fromEntries(new FormData(f)); s.run(async () => { await post("/api/corrections", { ...d, entityType, entityId }); f.reset(); return "Thank you. An administrator will check this against the official source."; }); }}>
    <Field label="What is wrong?" error={s.fields.message}>{(p) => <textarea {...p} className="textarea" name="message" maxLength={1500} required />}</Field><Field label="Link that shows the right information (optional)" error={s.fields.evidenceUrl}>{(p) => <input {...p} className="input" name="evidenceUrl" type="url" />}</Field><Status error={s.error} ok={s.ok} /><div><button className="btn sm" disabled={s.busy}>Send</button></div></form>;
}
