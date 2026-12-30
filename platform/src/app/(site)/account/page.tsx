import type { Metadata } from "next";
import Link from "next/link";
import { AiConsent, DeleteAccount, PasswordForm } from "@/components/account-forms";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "Account and privacy" };
export default async function Page() {
  const u = await requireUser("/account");
  return <><PageHead eyebrow="Account and privacy" title={u.name}><p className="muted">{u.email}</p></PageHead><div className="grid cols-2" style={{ gap: 32 }}><section className="box"><h2 className="h3">Change password</h2><PasswordForm /></section><div className="stack-lg"><section className="box"><h2 className="h3">AI guidance</h2><AiConsent on={!!u.aiConsentAt} /></section><section className="box"><h2 className="h3">Your information</h2><p>Download everything we hold about you, or change it on your <Link href="/profile">profile</Link>.</p><a className="btn ghost" href="/api/account" download>Download my data</a></section><section className="box"><h2 className="h3">Delete account</h2><DeleteAccount /></section></div></div></>;
}
