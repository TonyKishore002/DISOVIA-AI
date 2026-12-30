"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field, Status, post, useSubmit } from "./client";
export function AuthForm({ mode, next }: { mode: "login" | "register"; next: string | null }) {
  const s = useSubmit(), router = useRouter(), reg = mode === "register", q = next ? `?next=${encodeURIComponent(next)}` : "";
  return <form className="form" method="post" noValidate onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); s.run(async () => {
    const v = { email: d.get("email"), password: d.get("password") };
    const r = await post<{ role?: string }>(`/api/auth/${mode}`, reg ? { ...v, name: d.get("name"), agree: d.get("agree") === "on" } : v);
    router.replace(next ?? (reg ? "/profile?welcome=1" : r.role === "admin" ? "/admin" : "/dashboard")); router.refresh();
  }); }}>
    {reg && <Field label="Your name" error={s.fields.name}>{(p) => <input {...p} className="input" name="name" autoComplete="name" maxLength={80} />}</Field>}
    <Field label="Email" error={s.fields.email}>{(p) => <input {...p} className="input" type="email" name="email" autoComplete="email" />}</Field>
    <Field label="Password" hint={reg ? "At least 10 characters. A short sentence works well." : undefined} error={s.fields.password}>{(p) => <input {...p} className="input" type="password" name="password" autoComplete={reg ? "new-password" : "current-password"} />}</Field>
    {reg && <div className="stack-sm"><label className="check small"><input type="checkbox" name="agree" /><span>I have read the <Link href="/privacy" target="_blank">privacy page</Link> and the <Link href="/terms" target="_blank">terms</Link>. If I am under 18, a parent or guardian agrees too.</span></label>{s.fields.agree && <span className="err">{s.fields.agree}</span>}</div>}
    <Status error={s.error} ok={s.ok} /><button className="btn" disabled={s.busy}>{s.busy ? "Please wait" : reg ? "Create account" : "Sign in"}</button>
    <p className="small">{reg ? <>Already have an account? <Link href={`/login${q}`}>Sign in</Link></> : <>New here? <Link href={`/register${q}`}>Create an account</Link>. <Link href="/forgot">Forgot your password?</Link></>}</p>
  </form>;
}
export function ResetForm({ token }: { token: string }) {
  const s = useSubmit(), router = useRouter();
  return <form className="form" method="post" noValidate onSubmit={(e) => { e.preventDefault(); const password = new FormData(e.currentTarget).get("password"); s.run(async () => { await post("/api/auth/reset", { token, password }); router.replace("/login?reset=1"); }); }}>
    <Field label="New password" hint="At least 10 characters." error={s.fields.password}>{(p) => <input {...p} className="input" type="password" name="password" autoComplete="new-password" />}</Field><Status error={s.error} /><div><button className="btn" disabled={s.busy}>Save new password</button></div></form>;
}
