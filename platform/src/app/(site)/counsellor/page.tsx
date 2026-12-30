import type { Metadata } from "next";
import { CounsellorPage } from "@/components/counsellor-page";
export const metadata: Metadata = { title: "Counsellor" };
export default function Page() { return <CounsellorPage id={null} />; }
