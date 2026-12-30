import Link from "next/link";
import { PATHS, STREAM_KEYS } from "@/lib/paths";
export const StreamTabs = ({ base, now }: { base: string; now: string }) => <nav className="subnav" aria-label="Stream"><Link href={base} aria-current={now in PATHS ? undefined : "page"}>All</Link>{STREAM_KEYS.map((k) => <Link key={k} href={`${base}?stream=${k}`} aria-current={now === k ? "page" : undefined}>{PATHS[k].name}</Link>)}</nav>;
