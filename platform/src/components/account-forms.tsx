"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Field, Status, post, send, useSubmit } from "./client";
export function ForgotForm() {
  const s = useSubmit();
  return <form className="form" method="post" noValidate onSubmit={(e) => { e.preventDefault(); const email = new FormData(e.currentTarget).get("email"); s.run(async () => { await post("/api/auth/forgot", { email }); return "If an account uses that email, a link is on its way. Check your spam folder too."; }); }}><Field label="Email" error={s.fields.email}>{(p) => <input {...p} className="input" type="email" name="email" autoComplete="email" />}</Field><Status error={s.error} ok={s.ok} /><div><button className="btn" disabled={s.busy}>Email me a link</button></div></form>;
}
export function PasswordForm() {
  const s = useSubmit(), f = useRef<HTMLFormElement>(null);
  return <form ref={f} className="form" method="post" noValidate onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); s.run(async () => { await send("PUT", "/api/account", { current: d.get("current"), password: d.get("password") }); f.current?.reset(); return "Password changed. Other devices have been signed out."; }); }}><Field label="Current password" error={s.fields.current}>{(p) => <input {...p} className="input" type="password" name="current" autoComplete="current-password" />}</Field><Field label="New password" hint="At least 10 characters." error={s.fields.password}>{(p) => <input {...p} className="input" type="password" name="password" autoComplete="new-password" />}</Field><Status error={s.error} ok={s.ok} /><div><button className="btn" disabled={s.busy}>Change password</button></div></form>;
}
export function DeleteAccount() {
  const s = useSubmit(), router = useRouter(), [open, setOpen] = useState(false);
  if (!open) return <div><button className="btn danger" onClick={() => setOpen(true)}>Delete my account</button></div>;
  return <form className="form" method="post" noValidate onSubmit={(e) => { e.preventDefault(); const current = new FormData(e.currentTarget).get("current"); s.run(async () => { await send("DELETE", "/api/account", { current }); router.push("/"); router.refresh(); }); }}><p>This removes everything straight away and cannot be undone. Enter your password to confirm.</p><Field label="Your password" error={s.fields.current}>{(p) => <input {...p} className="input" type="password" name="current" autoComplete="current-password" />}</Field><Status error={s.error} /><div className="row"><button className="btn danger" disabled={s.busy}>Delete everything</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Keep my account</button></div></form>;
}
export function AiConsent({ on }: { on: boolean }) {
  const s = useSubmit(), router = useRouter();
  return <div className="stack-sm"><p>{on ? "AI guidance is on for you." : "AI guidance is off for you."}</p><div><button className="btn ghost sm" disabled={s.busy} onClick={() => s.run(async () => { await send("PUT", "/api/counsellor/consent", { consent: !on }); router.refresh(); })}>{on ? "Turn off AI guidance" : "Turn on AI guidance"}</button></div>{!on && <p className="hint">Turning this on sends your questions, answers, saved items and profile, without your name or email, to Anthropic’s Claude.</p>}<Status error={s.error} /></div>;
}
