import "server-only";
import type { User } from "./session";
import { aiReady } from "./ai-client";
export const aiState = async (u: User | null) => ({ ready: await aiReady(), consent: !!u?.aiConsentAt, admin: u?.role === "admin" });
