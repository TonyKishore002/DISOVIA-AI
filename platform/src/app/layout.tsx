import type { Metadata, Viewport } from "next";
import { after } from "next/server";
import "@fontsource/marcellus/latin-400.css";
import "@fontsource-variable/figtree";
import "./globals.css";
import { Header } from "@/components/header";
import { BackToTop, CompareTray } from "@/components/client";
import { Assistant } from "@/components/assistant";
import { aboutStudent } from "@/lib/server/about";
import { maybeUpdate } from "@/lib/server/live";
import { aiState } from "@/lib/server/ai-state";
import { getUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: { default: "Disovia: career guidance for engineering, medical and arts students in Tamil Nadu", template: "%s | Disovia" },
  description: "Find the career that fits you with AI guidance, then choose the right course and college in Tamil Nadu, with official sources for every key fact.",
};
export const viewport: Viewport = { themeColor: "#ffcf31" };

// Applies saved accessibility settings before the first paint.
const boot = `try{for(const k of["text","contrast","motion"]){const v=localStorage.getItem("a11y-"+k);if(v)document.documentElement.dataset[k]=v}}catch{}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await getUser(), [ai, about] = await Promise.all([aiState(u), u?.role === "student" ? aboutStudent(u.id) : null]);
  after(() => maybeUpdate()); // Looks at the official websites again when the last visit is old enough.
  return <html lang="en-IN" suppressHydrationWarning><body><script dangerouslySetInnerHTML={{ __html: boot }} /><a className="skip" href="#main">Skip to main content</a><Header user={u && { name: u.name, role: u.role }} /><main id="main" tabIndex={-1} style={{ outline: "none" }}>{children}</main><Assistant signedIn={!!u} ai={ai.ready} consent={ai.consent} admin={ai.admin} about={about} /><CompareTray /><BackToTop /></body></html>;
}
