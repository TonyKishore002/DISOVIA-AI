import "server-only";
import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { settings } from "@/db/schema";
import { decryptJson, encryptJson } from "./crypto";

export const MODEL = "claude-opus-5-6";
const KEY = "ai:anthropic-key", CONTEXT = "setting:anthropic-key";
export class AiUnavailable extends Error { constructor(public reason: "credentials" | "busy" | "refused" | "failed") { super(reason); } }

const off = () => (process.env.AI_COUNSELLOR ?? "on").toLowerCase() === "off";
/** Credentials on the server itself: environment variables, or a sign-in made with `ant auth login`. */
function serverCredentials() {
  const e = process.env;
  if (e.ANTHROPIC_API_KEY || e.ANTHROPIC_AUTH_TOKEN || e.ANTHROPIC_PROFILE || e.ANTHROPIC_FEDERATION_RULE_ID) return true;
  const root = e.ANTHROPIC_CONFIG_DIR || (process.platform === "win32" ? e.APPDATA && path.join(e.APPDATA, "Anthropic") : e.XDG_CONFIG_HOME ? path.join(e.XDG_CONFIG_HOME, "anthropic") : e.HOME && path.join(e.HOME, ".config", "anthropic"));
  try { return !!root && fs.readdirSync(path.join(/* turbopackIgnore: true */ root, "configs")).some((f) => f.endsWith(".json")); } catch { return false; }
}
async function storedKey() {
  const [s] = await (await getDb()).select().from(settings).where(eq(settings.key, KEY));
  if (!s) return null;
  try { return decryptJson<string>(s.value, CONTEXT); } catch { console.error("AI: the saved key cannot be read with the current DATA_ENCRYPTION_KEY"); return null; }
}
export async function saveKey(key: string, userId: number) {
  const v = { value: encryptJson(key, CONTEXT), updatedBy: userId, updatedAt: new Date() };
  await (await getDb()).insert(settings).values({ key: KEY, ...v }).onConflictDoUpdate({ target: settings.key, set: v });
}
export const removeKey = async () => { await (await getDb()).delete(settings).where(eq(settings.key, KEY)); };
/** Official websites the assistant may search for news newer than our records. */
export const OFFICIAL = ["tneaonline.org", "tn.gov.in", "annauniv.edu", "tnmedicalselection.org", "tnmedicalselection.net", "tnayushselection.org", "tnmgrmu.ac.in", "tngasa.in", "nta.ac.in", "nta.nic.in", "jeeadv.ac.in", "josaa.nic.in", "mcc.nic.in", "nmc.org.in", "nata.in", "coa.gov.in", "consortiumofnlus.ac.in", "scholarships.gov.in", "aicte-india.org", "ugc.gov.in", "nirfindia.org", "cbse.gov.in", "vit.ac.in"];
export const liveSearch = () => (process.env.AI_WEB_SEARCH ?? "on").toLowerCase() !== "off";
export const WEB = [
  { type: "web_search_20260318" as const, name: "web_search" as const, max_uses: 3, allowed_domains: OFFICIAL, allowed_callers: ["direct" as const] },
  { type: "web_fetch_20260318" as const, name: "web_fetch" as const, max_uses: 3, max_content_tokens: 12_000, allowed_domains: OFFICIAL, allowed_callers: ["direct" as const] },
];
export type AiSource = "off" | "saved" | "server" | "none";
export async function aiSource(): Promise<AiSource> { return off() ? "off" : (await storedKey()) ? "saved" : serverCredentials() ? "server" : "none"; }
/** True when credentials seem to exist. A failed sign-in is still handled when a request is made. */
export const aiReady = async () => ["saved", "server"].includes(await aiSource());

export async function aiClient(key?: string) {
  const k = key ?? (await storedKey()), opts = { maxRetries: 2, timeout: 170_000 };
  return k ? new Anthropic({ ...opts, apiKey: k, authToken: null }) : new Anthropic(opts);
}
export function toUnavailable(e: unknown): AiUnavailable {
  if (e instanceof AiUnavailable) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || (e instanceof Error && /credential|authentication method|api ?key|credit balance/i.test(e.message))) { console.error("AI: the credentials were not accepted, or the account has no credit"); return new AiUnavailable("credentials"); }
  if (e instanceof Anthropic.RateLimitError || (e instanceof Anthropic.APIError && (e.status ?? 0) >= 500) || e instanceof Anthropic.APIConnectionError) return new AiUnavailable("busy");
  console.error("AI:", e instanceof Error ? e.message : e);
  return new AiUnavailable("failed");
}
/** One real search of an official website, because an account can have web search switched off. */
async function testSearch(key?: string) {
  if (!liveSearch()) return "Live search of official websites is switched off by AI_WEB_SEARCH.";
  try {
    const m = await (await aiClient(key)).beta.messages.create({ model: MODEL, max_tokens: 2000, output_config: { effort: "low" }, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", tools: [{ ...WEB[0], max_uses: 1 }], messages: [{ role: "user", content: "Search once for the NEET UG official website, then reply with its address only." }] });
    return m.content.some((b) => b.type === "web_search_tool_result" && Array.isArray(b.content)) ? "Live search of official websites is working too." : "Live search did not return anything this time, so answers may use our records only.";
  } catch (e) { console.error("AI: the web search test failed", e instanceof Error ? e.message : e); return "Live search of official websites did not work. Check that web search is on in the Claude Console, under Settings, Capabilities. Until then the assistant uses our records only."; }
}
/** One very small real request, so an administrator knows whether guidance will work before students try it. */
export async function testAi(key?: string): Promise<{ ok: boolean; message: string }> {
  try {
    const m = await (await aiClient(key)).beta.messages.create({ model: MODEL, max_tokens: 1000, output_config: { effort: "low" }, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", messages: [{ role: "user", content: "Reply with the single word: ready" }] });
    return m.content.some((b) => b.type === "text") ? { ok: true, message: `Claude answered. AI guidance is working. ${await testSearch(key)}` } : { ok: false, message: "Claude answered, but without any text. Please try again." };
  } catch (e) {
    const why = e instanceof Anthropic.AuthenticationError ? "Anthropic did not accept these credentials. Check that the whole key was copied and that it has not been deleted."
      : e instanceof Error && /credit balance/i.test(e.message) ? "The key works, but the Anthropic account has no credit. Add credit in the Claude Console under Billing."
      : e instanceof Anthropic.PermissionDeniedError ? "This key is not allowed to use the Claude model that Disovia needs."
      : e instanceof Anthropic.RateLimitError ? "The account has reached its rate limit. Wait a minute and test again."
      : e instanceof Anthropic.NotFoundError ? "This account cannot use the Claude model that Disovia needs."
      : e instanceof Anthropic.APIConnectionError ? "We could not reach Anthropic. Check the server’s internet connection."
      : e instanceof Anthropic.APIError ? `Anthropic answered with an error (${e.status ?? "no status"}).` : "No usable credentials were found.";
    return { ok: false, message: why };
  }
}
