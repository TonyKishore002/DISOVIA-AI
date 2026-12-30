import { and, desc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { conversations, messages, type Citation } from "@/db/schema";
import { HELP, counsel, inDistress } from "@/lib/server/ai";
import { plainAnswer } from "@/lib/server/plain";
import { AiUnavailable, aiReady } from "@/lib/server/ai-client";
import { api, ApiError } from "@/lib/server/api";
export const maxDuration = 300;
const WHY = { credentials: "The AI is not set up correctly on this website, so here is an answer from our records instead.", busy: "The AI is busy or cannot be reached, so here is an answer from our records instead.", failed: "The AI could not finish its answer, so here is an answer from our records instead." };
export const POST = api({ auth: "user", body: z.object({ conversationId: z.number().int().positive(), message: z.string().trim().min(1, "Write a message first").max(2000, "Please keep your message under 2,000 characters"), page: z.string().regex(/^\/[a-z0-9/-]{0,140}$/).optional().catch(undefined) }), limit: { name: "chat", max: 40, seconds: 3600 } }, async ({ req, user, body }) => {
  const db = await getDb();
  const [conv] = await db.select().from(conversations).where(and(eq(conversations.id, body.conversationId), eq(conversations.userId, user.id)));
  if (!conv) throw new ApiError(404, "This chat no longer exists.");
  const useAi = !!user.aiConsentAt && (await aiReady());
  await db.insert(messages).values({ conversationId: conv.id, role: "user", content: body.message });
  const rows = (await db.select().from(messages).where(and(eq(messages.conversationId, conv.id), ne(messages.mode, "error"))).orderBy(desc(messages.id)).limit(24)).reverse();
  while (rows.length && rows[0].role !== "user") rows.shift();
  await db.update(conversations).set({ updatedAt: new Date(), ...(["New chat", "About my assessment"].includes(conv.title) ? { title: body.message.replace(/\s+/g, " ").slice(0, 60) } : {}) }).where(eq(conversations.id, conv.id));
  const enc = new TextEncoder(), stop = new AbortController(); req.signal.addEventListener("abort", () => stop.abort());
  const out = new ReadableStream({
    async start(ctl) {
      const emit = (e: object) => { try { ctl.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch {} };
      const save = async (content: string, mode: "ai" | "lookup" | "error", citations: Citation[] = []) => { const [m] = await db.insert(messages).values({ conversationId: conv.id, role: "assistant", content, mode, citations }).returning(); emit({ t: "done", message: { id: m.id, role: m.role, content, mode, citations } }); };
      try {
        const care = inDistress(body.message);
        if (!useAi) { const r = await plainAnswer(body.message, { userId: user.id, page: body.page }); await save(care ? HELP : r.content, "lookup", r.citations); return; }
        try { const r = await counsel({ userId: user.id, assessmentId: conv.assessmentId, page: body.page, history: rows.map((m) => ({ role: m.role, content: m.content })), signal: stop.signal, emit }); await save(care && !r.content.includes("14416") ? `${HELP}\n\n${r.content}` : r.content, "ai", r.citations); }
        catch (e) {
          if (stop.signal.aborted) return;
          const reason = e instanceof AiUnavailable ? e.reason : "failed";
          if (care) return await save(HELP, "lookup");
          if (reason === "refused") return await save("I cannot help with that one. I can help with careers, courses, colleges, scholarships and exams.", "error");
          const r = await plainAnswer(body.message, { userId: user.id, page: body.page }); await save(`${WHY[reason]}\n\n${r.content}`, "lookup", r.citations);
        }
      } catch (e) { console.error(e); emit({ t: "error", v: "Something went wrong on our side. Please try again." }); }
      finally { try { ctl.close(); } catch {} }
    },
    cancel() { stop.abort(); },
  });
  return new Response(out, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
});
