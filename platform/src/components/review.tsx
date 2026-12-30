"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { REPORT_REASONS } from "@/lib/validation";
import { CatchUp, Field, Status, post, send, useSubmit } from "./client";
export function ReviewForm({ collegeId, existing }: { collegeId: number; existing?: { id: number; status: string; note: string | null } }) {
  const s = useSubmit(), router = useRouter(), [rating, setRating] = useState(0), [honest, setHonest] = useState(false), [open, setOpen] = useState(!existing);
  // Said as soon as the server accepts the review, without waiting for the page to refresh.
  if (!open && (!existing || s.ok)) return <div className="box" role="status"><p className="strong">Your review is waiting to be checked.</p><p>Thank you. A person will check it before it appears.</p></div>;
  if (!open && existing) return <div className="box"><p className="strong">Your review is {existing.status === "pending" ? "waiting to be checked" : existing.status === "approved" ? "published" : "not published"}.</p>{existing.note && <p>{existing.note}</p>}<div className="row"><button className="btn ghost sm" onClick={() => setOpen(true)}>Write it again</button><button className="btn ghost sm" onClick={() => s.run(async () => { await send("DELETE", `/api/reviews/${existing.id}`); router.refresh(); })}>Delete it</button></div><Status error={s.error} /></div>;
  return <form className="form box" method="post" onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); s.run(async () => { await post("/api/reviews", { relation: d.relation, title: d.title, body: d.body, rating, honest, collegeId }); router.refresh(); return "Thank you. A person will check your review before it appears."; }).then((ok) => { if (ok) setOpen(false); }); }}>
    <CatchUp /><h3>Write a review</h3><Field label="I am a" error={s.fields.relation}>{(p) => <select {...p} className="select" name="relation" defaultValue=""><option value="" disabled>Please select</option><option>Current student</option><option>Graduate</option><option>Former student</option></select>}</Field>
    <fieldset className="field"><legend style={{ marginBottom: 8 }}>Rating out of 5</legend><div className="scale" style={{ justifyContent: "flex-start" }}>{[1, 2, 3, 4, 5].map((n) => <label className="chip" key={n}><input type="radio" name="rating" checked={rating === n} onChange={() => setRating(n)} aria-label={`${n} out of 5`} /><span>{n}</span></label>)}</div>{s.fields.rating && <span className="err">{s.fields.rating}</span>}</fieldset>
    <Field label="Title" error={s.fields.title}>{(p) => <input {...p} className="input" name="title" maxLength={100} />}</Field><Field label="Your experience" hint="Teaching, labs, hostel, transport, placements. Please do not name staff or other students." error={s.fields.body}>{(p) => <textarea {...p} className="textarea" name="body" maxLength={3000} rows={6} />}</Field>
    <label className="check small"><input type="checkbox" checked={honest} onChange={(e) => setHonest(e.target.checked)} /><span>This is my own honest experience, and nobody paid me to write it.</span></label>{s.fields.honest && <span className="err">{s.fields.honest}</span>}<Status error={s.error} ok={s.ok} /><div><button className="btn" disabled={s.busy}>Send for checking</button></div></form>;
}
export function ReportReview({ id }: { id: number }) {
  const [open, setOpen] = useState(false), s = useSubmit();
  if (s.ok) return <p className="small" role="status">{s.ok}</p>;
  if (!open) return <button className="small link" onClick={() => setOpen(true)}>Report</button>;
  return <form className="row" method="post" onSubmit={(e) => { e.preventDefault(); const reason = new FormData(e.currentTarget).get("reason"); s.run(async () => { await post(`/api/reviews/${id}`, { reason }); return "Reported. Thank you."; }); }}><label className="sr" htmlFor={"rr" + id}>Reason</label><select id={"rr" + id} name="reason" className="select" style={{ width: "auto", minHeight: 40, paddingBlock: 6 }}>{REPORT_REASONS.map((r) => <option key={r}>{r}</option>)}</select><button className="btn sm" disabled={s.busy}>Send report</button>{s.error && <span className="err">{s.error}</span>}</form>;
}
