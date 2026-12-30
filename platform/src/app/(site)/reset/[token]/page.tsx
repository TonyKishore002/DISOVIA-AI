import type { Metadata } from "next";
import { ResetForm } from "@/components/auth-form";
import { PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { return <><PageHead eyebrow="Your account" title="Choose a new password" /><div style={{ maxWidth: 480 }}><ResetForm token={(await params).token} /></div></>; }
