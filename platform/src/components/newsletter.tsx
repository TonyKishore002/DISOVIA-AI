"use client";
import { useRef, useState } from "react";
import { CatchUp, Field, Status, post, useSubmit } from "./client";
export function Newsletter() {
  const s = useSubmit(), form = useRef<HTMLFormElement>(null), [ok, setOk] = useState(false);
  return <form ref={form} className="form" method="post" noValidate onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); s.run(async () => { await post("/api/subscribe", { ...d, consent: ok }); form.current?.reset(); setOk(false); return "You are on the list. Thank you."; }); }}>
    <CatchUp /><div className="form-row"><Field label="First name *" error={s.fields.firstName}>{(p) => <input {...p} className="input" name="firstName" autoComplete="given-name" maxLength={60} required />}</Field><Field label="Last name" error={s.fields.lastName}>{(p) => <input {...p} className="input" name="lastName" autoComplete="family-name" maxLength={60} />}</Field></div>
    <Field label="Email *" error={s.fields.email}>{(p) => <input {...p} className="input" name="email" type="email" autoComplete="email" maxLength={200} required />}</Field>
    <Field label="I want to hear about *" error={s.fields.interest}>{(p) => <select {...p} className="select" name="interest" defaultValue="" required><option value="" disabled>Please select</option><option value="exams">Entrance exam dates</option><option value="scholarships">Scholarship deadlines</option><option value="all">Both</option></select>}</Field>
    <label className="check small"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>Keep my details so Disovia can email me. I can ask to be removed at any time.</span></label>{s.fields.consent && <span className="err">{s.fields.consent}</span>}
    <Status error={s.error} ok={s.ok} /><div><button className="btn" disabled={s.busy}>{s.busy ? "Sending…" : "Submit"}</button></div></form>;
}
