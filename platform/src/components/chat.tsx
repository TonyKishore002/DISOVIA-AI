"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, Square } from "lucide-react";
import { CatchUp, Status, post } from "./client";

export type Msg = { id: number; role: "user" | "assistant"; content: string; mode: "ai" | "lookup" | "error"; citations: { title: string; url: string; external: boolean }[] };
/** Small Markdown renderer. It builds React elements, so text from the model can never become HTML. */
function inline(s: string, live: boolean): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g).map((x, i) => {
    const b = /^\*\*([^*]+)\*\*$/.exec(x); if (b) return <strong key={i}>{inline(b[1], live)}</strong>;
    const l = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(x); if (!l) return <Fragment key={i}>{x}</Fragment>;
    if (live) return <span key={i}>{l[1]}</span>;
    return l[2].startsWith("/") && !l[2].startsWith("//") ? <Link key={i} href={l[2]}>{l[1]}</Link> : /^https?:\/\//.test(l[2]) ? <a key={i} href={l[2]} target="_blank" rel="noopener noreferrer nofollow">{l[1]}</a> : <span key={i}>{l[1]}</span>;
  });
}
export function Markdown({ text, live = false }: { text: string; live?: boolean }) {
  const out: ReactNode[] = []; let list: { ol: boolean; items: string[] } | null = null, para: string[] = [];
  const flush = () => { if (para.length) out.push(<p key={out.length}>{inline(para.join(" "), live)}</p>); para = []; if (list) { const T = list.ol ? "ol" : "ul"; out.push(<T key={out.length}>{list.items.map((t, i) => <li key={i}>{inline(t, live)}</li>)}</T>); } list = null; };
  for (const line of text.split("\n")) {
    const u = /^\s*[-*•]\s+(.*)/.exec(line), o = /^\s*\d+[.)]\s+(.*)/.exec(line), h = /^#{1,6}\s+(.*)/.exec(line);
    if (u || o) { if (para.length || (list && list.ol !== !!o)) flush(); (list ??= { ol: !!o, items: [] }).items.push((u ?? o)![1]); }
    else if (h) { flush(); out.push(<p key={out.length} className="strong">{inline(h[1], live)}</p>); }
    else if (!line.trim()) { if (para.length) flush(); }
    else { if (list) flush(); para.push(line.trim()); }
  }
  flush(); return <div className="md">{out}</div>;
}
const START = ["What careers could suit me?", "Which medical courses do not need NEET?", "Which colleges in Coimbatore teach computer science?", "Which scholarships can help me?"];
const TALK = ["Why did these careers come up for me?", "How are the top two different?", "What should I do next?"];
export function Chat({ id, initial, ai, consent, fromAssessment, embedded = false, page, ideas, ask: asked }: { id: number | null; initial: Msg[]; ai: boolean; consent: boolean; fromAssessment: boolean; embedded?: boolean; page?: string; ideas?: string[]; ask?: { text: string; n: number } | null }) {
  const [msgs, setMsgs] = useState(initial), [text, setText] = useState(""), [live, setLive] = useState<{ status: string; text: string } | null>(null), [error, setError] = useState(""), router = useRouter(), cid = useRef(id), done = useRef(0);
  const log = useRef<HTMLDivElement>(null), ctl = useRef<AbortController | null>(null), box = useRef<HTMLTextAreaElement>(null), stick = useRef(true);
  useEffect(() => { const e = log.current; if (e && stick.current) e.scrollTop = e.scrollHeight; }, [msgs, live]);
  useEffect(() => () => ctl.current?.abort(), []);
  // A question sent from a button elsewhere on the page.
  useEffect(() => { if (asked && asked.n !== done.current && !live) { done.current = asked.n; void ask(asked.text); } }, [asked, live]);
  async function ask(q: string) {
    const message = q.trim(); if (!message || live) return;
    setError(""); setText(""); stick.current = true; setMsgs((m) => [...m, { id: -Date.now(), role: "user", content: message, mode: "ai", citations: [] }]); setLive({ status: "Thinking", text: "" });
    let conv = cid.current, finished = false; ctl.current = new AbortController();
    try {
      if (!conv) conv = (await post<{ id: number }>("/api/counsellor/conversations", {})).id; cid.current = conv;
      const r = await fetch("/api/counsellor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ conversationId: conv, message, page }), signal: ctl.current.signal });
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => ({}))).error ?? "Something went wrong. Please try again.");
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = "";
      for (;;) {
        const { done, value } = await reader.read(); if (done) break; buf += value;
        const lines = buf.split("\n"); buf = lines.pop()!;
        for (const line of lines) { const e = JSON.parse(line); if (e.t === "text") setLive((l) => ({ status: "", text: (l?.text ?? "") + e.v })); else if (e.t === "status") setLive((l) => ({ status: e.v, text: l?.text ?? "" })); else if (e.t === "done") { finished = true; setMsgs((m) => [...m, e.message]); } else throw new Error(e.v); }
      }
      if (!finished) throw new Error("The answer stopped early. Please ask again.");
    } catch (e) { if (ctl.current?.signal.aborted) setError("Stopped."); else { setError((e as Error).message === "Failed to fetch" ? "We could not reach the server. Check your connection and try again." : (e as Error).message); setText(message); } }
    setLive(null);
    if (!embedded) if (!id && conv) router.replace(`/counsellor/${conv}`); else router.refresh();
    box.current?.focus();
  }
  return <div className="chat-main"><div className="chat-log" ref={log} tabIndex={0} role="log" aria-label="Questions and answers" onScroll={(e) => { const t = e.currentTarget; stick.current = t.scrollHeight - t.scrollTop - t.clientHeight < 80; }}>
    {!msgs.length && !live && <div className="stack"><h2 className="h3">What would you like to know?</h2><p className="muted">{ai && consent ? "I can see your profile and your latest assessment. Facts come from Disovia’s records, and I check official websites for the latest dates and news." : "Ask how to apply, what a course is for, or which scholarships fit you. I answer from our records and your profile."}</p><div className="chips">{(ideas ?? (fromAssessment && ai && consent ? TALK : START)).map((s) => <button key={s} className="btn ghost sm" onClick={() => ask(s)}>{s}</button>)}</div></div>}
    {msgs.map((m) => m.role === "user" ? <div className="msg user" key={m.id}><span className="sr">You: </span>{m.content}</div> : <div className="msg" key={m.id}><p className="row"><span className={`tag ${m.mode === "ai" ? "iris" : ""}`}>{m.mode === "ai" ? "Answered by AI" : m.mode === "lookup" ? "From our records, not AI" : "AI"}</span></p><Markdown text={m.content} />{m.citations.length > 0 && <div className="src"><p>Sources</p><ul className="chips" style={{ listStyle: "none", marginTop: 6 }}>{m.citations.map((c) => <li key={c.url}>{c.external ? <a className="tag" href={c.url} target="_blank" rel="noopener noreferrer nofollow">{c.title} ↗</a> : <Link className="tag" href={c.url}>{c.title}</Link>}</li>)}</ul></div>}</div>)}
    {live && <div className="msg"><p className="row"><span className="tag iris">{ai && consent ? "AI" : "Searching"}</span></p>{live.text && <Markdown text={live.text} live />}{(live.status || !live.text) && <p className="muted typing">{live.status || "Thinking"}</p>}</div>}
  </div><div><div style={{ paddingInline: 16 }}><Status error={error} /></div><form className="chat-form" method="post" onSubmit={(e) => { e.preventDefault(); ask(text); }}><CatchUp /><label className="sr" htmlFor="chat-in">Your message</label><textarea ref={box} id="chat-in" className="textarea" rows={1} maxLength={2000} placeholder="Type your question" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(text); } }} />{live ? <button type="button" className="btn" style={{ minHeight: 54 }} aria-label="Stop" onClick={() => ctl.current?.abort()}><Square /></button> : <button className="btn" style={{ minHeight: 54 }} aria-label="Send" disabled={!text.trim()}><ArrowUp /></button>}</form></div></div>;
}
