import { api } from "@/lib/server/api";
import { endSession } from "@/lib/server/session";
export const POST = api({ auth: "public" }, async () => { await endSession(); });
