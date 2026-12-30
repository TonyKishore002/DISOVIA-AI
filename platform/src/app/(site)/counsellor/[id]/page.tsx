import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CounsellorPage } from "@/components/counsellor-page";
export const metadata: Metadata = { title: "Counsellor" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; if (!/^\d{1,9}$/.test(id)) notFound(); return <CounsellorPage id={Number(id)} />; }
