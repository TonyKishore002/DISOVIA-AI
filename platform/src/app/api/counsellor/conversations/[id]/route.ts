import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { conversations } from "@/db/schema";
import { api } from "@/lib/server/api";
export const DELETE = api({ auth: "user" }, async ({ user, params }) => { await (await getDb()).delete(conversations).where(and(eq(conversations.id, Number(params.id) || 0), eq(conversations.userId, user.id))); });
