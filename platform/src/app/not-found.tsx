import Link from "next/link";
import { PageHead } from "@/components/ui";
export default function NotFound() { return <div className="page wrap"><PageHead eyebrow="Page not found" title="We could not find that page"><p className="lead">It may have moved, or the address may have a typing mistake.</p><div className="row"><Link className="btn" href="/">Go to the home page</Link><Link className="btn ghost" href="/search">Search</Link></div></PageHead></div>; }
