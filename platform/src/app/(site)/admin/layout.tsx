import type { Metadata } from "next";
import { AdminNav } from "@/components/admin";
import { requireAdmin } from "@/lib/server/session";
export const metadata: Metadata = { title: "Admin", robots: { index: false } };
/** Every page and every API route also checks the role itself; this is only the first gate. */
export default async function Layout({ children }: { children: React.ReactNode }) { await requireAdmin(); return <><p className="eyebrow" style={{ marginBottom: 14 }}>Admin</p><AdminNav />{children}</>; }
