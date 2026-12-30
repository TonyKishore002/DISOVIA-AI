import { ConnectAi } from "@/components/connect-ai";
import { Ext } from "@/components/ui";
import { aiSource } from "@/lib/server/ai-client";
import { requireAdmin } from "@/lib/server/session";
export default async function Page() {
  await requireAdmin(); const source = await aiSource();
  return <div className="split"><div className="stack-lg"><section className="stack"><h1>Connect AI</h1><p className="lead">Career reports, fit checks, personal plans, reflection questions and answers to students’ questions are all written by Claude, through Anthropic’s API.</p>
    <p className={`notice ${source === "saved" || source === "server" ? "good" : source === "off" ? "bad" : ""}`}>{{ saved: "A key is saved here. Send a test to confirm that it works.", server: "This server has its own credentials. Send a test to confirm that they work.", none: "Not connected yet. Students see the fixed matching method and a plain records search, and pages say that AI is not connected.", off: "AI is switched off on this server (AI_COUNSELLOR=off)." }[source]}</p><ConnectAi source={source} /></section></div>
    <aside className="box stack"><h2 className="h3">How to get a key</h2><ol className="steps"><li><span>Sign in to the <Ext href="https://platform.claude.com/">Claude Console</Ext>. This is separate from a claude.ai account.</span></li><li><span>Add credit under Billing. Each report uses a small amount.</span></li><li><span>Create a key under API keys, copy it and paste it here.</span></li></ol><p className="small muted">The key is tested, encrypted and kept on this server. It is never shown again or sent to a browser. A developer can instead sign in on the server with <code>ant auth login</code>, or set ANTHROPIC_API_KEY.</p></aside></div>;
}
