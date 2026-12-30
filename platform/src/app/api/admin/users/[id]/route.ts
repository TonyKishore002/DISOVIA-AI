import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { sessions, users } from "@/db/schema";
import { api, ApiError, audit } from "@/lib/server/api";
import { resetLink } from "@/lib/server/resets";
export const POST = api({ auth: "admin", body: z.object({ action: z.enum(["suspend", "restore", "make_admin", "make_student", "reset_link"]) }), limit: { name: "admin-users", max: 100, seconds: 3600 } }, async ({ req, user, body, params }) => {
  const db = await getDb(), id = Number(params.id) || 0, [u] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.id, id)); if (!u) throw new ApiError(404, "That account no longer exists.");
  // Nobody can lock themselves out, so at least one administrator always remains.
  if (u.id === user.id) throw new ApiError(400, "Use your own account page to change your account.");
  let link: string | undefined;
  if (body.action === "reset_link") {
    link = await resetLink(id, process.env.APP_URL || new URL(req.url).origin, 24);
  } else {
    await db.update(users).set(body.action === "suspend" ? { status: "suspended" } : body.action === "restore" ? { status: "active" } : { role: body.action === "make_admin" ? "admin" : "student" }).where(eq(users.id, id));
    if (body.action !== "restore") await db.delete(sessions).where(eq(sessions.userId, id));
  }
  await audit(user, `user.${body.action}`, `user:${id}`); return { link };
});
