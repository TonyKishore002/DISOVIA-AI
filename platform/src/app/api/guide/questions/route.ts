import { api } from "@/lib/server/api";
import { reflect } from "@/lib/server/guide";
import { answersBody } from "@/lib/validation";
export const maxDuration = 120;
export const POST = api({ auth: "user", body: answersBody, limit: { name: "guide", max: 40, seconds: 3600 } }, ({ user, body }) => reflect(user.id, body, !!user.aiConsentAt));
