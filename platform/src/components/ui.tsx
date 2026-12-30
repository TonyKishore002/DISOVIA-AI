import Link from "next/link";
import type { ReactNode } from "react";
import { UNAVAILABLE } from "@/lib/constants";
import type { WindowStatus } from "@/lib/dates";
import { Logo } from "./icons";

export const Eyebrow = ({ children }: { children: ReactNode }) => <p className="eyebrow">{children}</p>;
export const PageHead = ({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) => <header className="page-head"><Eyebrow>{eyebrow}</Eyebrow><h1 className="title">{title}</h1>{children}</header>;
/** Shows a value, or says plainly that it is not confirmed. */
export const Val = ({ children }: { children?: ReactNode }) => children === null || children === undefined || children === "" || children === false ? <span className="na">{UNAVAILABLE}</span> : <>{children}</>;
export const Fact = ({ label, children }: { label: string; children?: ReactNode }) => <div><dt>{label}</dt><dd><Val>{children}</Val></dd></div>;
export const Ext = ({ href, children, className = "link" }: { href: string; children: ReactNode; className?: string }) => <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={className}>{children}<span className="sr"> (opens in a new tab)</span></a>;
export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => <div className="empty"><h3>{title}</h3>{children && <div className="muted">{children}</div>}{action}</div>;

const W: Record<WindowStatus, [string, string]> = { open: ["good", "Open now"], closing: ["warn", "Closing soon"], upcoming: ["blue", "Not open yet"], closed: ["bad", "Closed"], admission: ["iris", "Applied for during admission"], ongoing: ["good", "Ongoing scheme"], unknown: ["", "Dates unavailable"] };
export const WindowTag = ({ status, daysLeft }: { status: WindowStatus; daysLeft?: number }) => <span className={`tag ${W[status][0]}`}>{W[status][1]}{daysLeft !== undefined && (daysLeft === 0 ? ": last day today" : `: ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`)}</span>;
export const ExamTag = ({ s }: { s: { status: string; next?: { label: string }; daysToNext?: number } }) => s.status === "apply" ? <span className="tag good">Applications open: {s.daysToNext === 0 ? "last day today" : `${s.daysToNext} days left`}</span> : s.status === "scheduled" ? <span className="tag blue">Next: {s.next!.label}</span> : s.status === "over" ? <span className="tag bad">This cycle is over</span> : <span className="tag">Dates unavailable</span>;

export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return <nav className="pager" aria-label="Pages">{page > 1 ? <Link className="btn ghost sm" href={href(page - 1)}>Previous</Link> : null}<span>Page {page} of {pages}</span>{page < pages ? <Link className="btn ghost sm" href={href(page + 1)}>Next</Link> : null}</nav>;
}

export function Footer() {
  return <footer className="footer"><div className="foot-top"><div className="stack"><Link href="/" className="logo" aria-label="Disovia home"><Logo /></Link><p className="muted" style={{ maxWidth: "36ch" }}>Independent career and higher-education guidance for students in Tamil Nadu.</p></div>
    <nav className="foot-links" aria-label="Explore"><h3>Explore</h3><Link href="/assessment">Career assessment</Link><Link href="/careers">Careers</Link><Link href="/courses">Courses</Link><Link href="/colleges">Colleges</Link><Link href="/scholarships">Scholarships</Link><Link href="/exams">Entrance exams</Link></nav>
    <nav className="foot-links" aria-label="Streams"><h3>Streams</h3><Link href="/streams/engineering">Engineering</Link><Link href="/streams/medical">Medical</Link><Link href="/streams/arts">Arts and science</Link></nav>
    <nav className="foot-links" aria-label="About"><h3>About</h3><Link href="/updates">Live updates</Link><Link href="/sources">Our sources</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms and review rules</Link><Link href="/credits">Credits</Link></nav></div>
    <div className="foot-legal"><p>Disovia is not a government website and is not connected with any college, board or examination body. Always confirm with the official source before you apply or pay.</p><p className="muted">Career interest, skill and task data: O*NET 31.1 Database by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA), used under CC BY 4.0. Disovia has modified this information. USDOL/ETA has not approved, endorsed or tested these modifications.</p></div></footer>;
}
