import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/account-forms";
import { PageHead } from "@/components/ui";
import { mailReady } from "@/lib/server/mail";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Forgot your password" };
export default function Page() { return mailReady() ? <><PageHead eyebrow="Your account" title="Forgot your password?"><p className="lead">Enter the email you signed up with. We will send you a link that works once, for one hour.</p></PageHead><div style={{ maxWidth: 520 }}><ForgotForm /></div></> : <><PageHead eyebrow="Your account" title="Forgot your password?"><p className="lead">This website does not send emails yet, so an administrator has to help you.</p></PageHead><div className="prose"><ol><li>Contact the administrator of this website and tell them the email you signed up with.</li><li>They will check that it is you, then give you a private link.</li><li>Open the link within 24 hours and choose a new password. It works once.</li></ol><p>Never share your password with anyone, including an administrator.</p><p><Link className="btn" href="/login">Back to sign in</Link></p></div></>; }
