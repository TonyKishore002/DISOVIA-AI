import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { PageHead } from "@/components/ui";
import { safeNext } from "@/lib/next-path";
import { getUser } from "@/lib/server/session";
export const metadata: Metadata = { title: "Create an account" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const p = await searchParams, next = safeNext(p.next);
  if (await getUser()) redirect(next ?? "/dashboard");
  return <div className="auth"><div><PageHead eyebrow="Your account" title="Start finding your path"><p className="lead">Free for students. Save what you find and get suggestions that fit you.</p></PageHead>{p.reset && <p className="notice good" style={{ marginBottom: 22 }}>Your password has been changed. Please sign in.</p>}<AuthForm mode="register" next={next} /></div><div className="auth-img"><Image src="/images/Y2AHVPYB51.jpg" alt="" width={900} height={1100} priority /></div></div>;
}
