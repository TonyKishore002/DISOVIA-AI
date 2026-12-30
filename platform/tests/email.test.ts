import net from "node:net";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { handle } from "@/db/client";
import { passwordResets, users } from "@/db/schema";
import { mailReady } from "@/lib/server/mail";
import { emailReset } from "@/lib/server/resets";
let h: Awaited<ReturnType<typeof handle>>, srv: net.Server; const mails: string[] = [];
beforeAll(async () => {
  h = await handle(); await h.migrate(); await h.db.insert(users).values([{ email: "a@example.com", name: "A", passwordHash: "x" }, { email: "b@example.com", name: "B", passwordHash: "x", status: "suspended" }]);
  // A very small mail server that keeps what it receives.
  srv = net.createServer((c) => { let data = false, buf = ""; c.on("error", () => {}); c.write("220 test\r\n"); c.on("data", (d) => { if (data) { buf += d; if (buf.endsWith("\r\n.\r\n")) { mails.push(buf.replace(/=\r\n/g, "")); buf = ""; data = false; c.write("250 ok\r\n"); } } else for (const l of d.toString().split("\r\n").filter(Boolean)) { if (/^DATA/i.test(l)) { data = true; c.write("354 go\r\n"); } else if (/^QUIT/i.test(l)) c.end("221 bye\r\n"); else c.write("250 ok\r\n"); } }); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r)); process.env.SMTP_URL = `smtp://127.0.0.1:${(srv.address() as AddressInfo).port}`; process.env.MAIL_FROM = "Disovia <no-reply@example.com>"; process.env.APP_URL = "https://disovia.example";
});
afterAll(async () => { srv.close(); await h.close(); });
it("emails a one-time link only to an active account", async () => {
  expect(mailReady()).toBe(true); await emailReset("nobody@example.com"); await emailReset("b@example.com"); expect(mails).toEqual([]);
  await emailReset("a@example.com"); expect(mails.length).toBe(1); expect(mails[0]).toContain("https://disovia.example/reset/"); expect(mails[0]).toContain("To: a@example.com");
  await emailReset("a@example.com"); const [u] = await h.db.select().from(users).where(eq(users.email, "a@example.com")), r = await h.db.select().from(passwordResets).where(eq(passwordResets.userId, u.id)); expect(r.filter((x) => !x.usedAt).length).toBe(1);
  delete process.env.APP_URL; expect(mailReady()).toBe(false);
});
