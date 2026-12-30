"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Status, post, send, useSubmit } from "./client";
export function TalkButton({ assessmentId }: { assessmentId?: number }) {
  const s = useSubmit(), router = useRouter();
  return <><button className="btn ghost" disabled={s.busy} onClick={() => s.run(async () => { const r = await post<{ id: number }>("/api/counsellor/conversations", { assessmentId }); router.push(`/counsellor/${r.id}`); })}>Ask about my result</button><Status error={s.error} /></>;
}
export function DeleteButton({ url, to, label, ask }: { url: string; to?: string; label: string; ask: string }) {
  const s = useSubmit(), router = useRouter(), [sure, setSure] = useState(false);
  if (!sure) return <button className="btn ghost sm" onClick={() => setSure(true)}>{label}</button>;
  return <span className="row" role="group" aria-label={ask}><span className="small">{ask}</span><button className="btn danger sm" disabled={s.busy} onClick={() => s.run(async () => { await send("DELETE", url); if (to) router.push(to); router.refresh(); })}>Yes, delete</button><button className="btn ghost sm" onClick={() => setSure(false)}>Keep it</button><Status error={s.error} /></span>;
}
