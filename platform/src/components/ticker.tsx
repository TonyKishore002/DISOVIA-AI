"use client";
import Link from "next/link";
import { useState } from "react";
import { Pause, Play } from "lucide-react";
export type Tick = { href: string; tag: string; tone: string; name: string; when: string };
/** A slim moving strip of open applications. It can be paused, and it stands still for people who prefer less movement. */
export function Ticker({ items }: { items: Tick[] }) {
  const [still, setStill] = useState(false);
  if (items.length < 3) return null;
  const row = (copy: boolean) => <ul className="tick-row" aria-hidden={copy || undefined}>{items.map((x) => <li key={x.href + x.when}><Link href={x.href} tabIndex={copy ? -1 : undefined}><span className={`tag ${x.tone}`}>{x.tag}</span><b>{x.name}</b><span>{x.when}</span></Link></li>)}</ul>;
  return <section className={`tick${still ? " still" : ""}`} aria-label="Open applications and dates" style={{ "--n": items.length } as React.CSSProperties}><Link className="tick-head" href="/updates"><i className="live-dot" aria-hidden="true" />Live dates</Link><div className="tick-view" tabIndex={0} role="group" aria-label="Scrolling list of dates">{row(false)}{row(true)}</div><button className="tick-stop" aria-label={still ? "Play the moving dates" : "Pause the moving dates"} onClick={() => setStill(!still)}>{still ? <Play /> : <Pause />}</button></section>;
}
