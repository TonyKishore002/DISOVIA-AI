import "server-only";
import { createHash } from "node:crypto";
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { pageLines } from "@/lib/live-read";

/** True for addresses inside this server's own network, which a source check must never reach. */
export function isPrivate(ip: string): boolean {
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase(), v4 = /(?:^|:)(\d+\.\d+\.\d+\.\d+)$/.exec(x); if (v4) return isPrivate(v4[1]);
    // Only global unicast (2000::/3) is public. That leaves out loopback, link-local, unique-local, mapped and NAT64 addresses.
    return !/^[23][0-9a-f]{3}:/.test(x) || x.startsWith("2002:") || x.startsWith("2001:0:") || x.startsWith("2001::");
  }
  const [a, b] = ip.split(".").map(Number);
  return !net.isIPv4(ip) || a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
}
/** The address is checked in the same lookup the connection uses, so a changing DNS answer cannot slip past. */
const lookup: net.LookupFunction = (host, opts, cb) => dns.lookup(host, { ...opts, all: true }, (e, list) => {
  if (e) return cb(e, "", 0);
  if (!list.length || list.some((x) => isPrivate(x.address))) return cb(new Error("This address is not on the public internet"), "", 0);
  if ((opts as { all?: boolean }).all) (cb as unknown as (e: null, l: dns.LookupAddress[]) => void)(null, list); else cb(null, list[0].address, list[0].family);
});
export type Fetched = { status: number; type: string; body: Buffer; url: string };
export function fetchPublic(address: string, o: { maxBytes?: number; ms?: number; hops?: number } = {}): Promise<Fetched> {
  return new Promise((ok, bad) => {
    let u: URL; try { u = new URL(address); } catch { return bad(new Error("The address is not valid")); }
    const host = u.hostname.replace(/^\[|\]$/g, "");
    if (!["http:", "https:"].includes(u.protocol) || u.username || (u.port && !["80", "443"].includes(u.port))) return bad(new Error("Only ordinary web addresses are allowed"));
    if (net.isIP(host) && isPrivate(host)) return bad(new Error("This address is not on the public internet"));
    const max = o.maxBytes ?? 15_000_000, ms = o.ms ?? 20_000;
    const r = (u.protocol === "https:" ? https : http).get(u, { lookup, headers: { "user-agent": "Mozilla/5.0 (compatible; SourceChecker/1.0)", accept: "*/*", "accept-encoding": "identity" } }, (res) => {
      const st = res.statusCode ?? 0;
      if (st >= 300 && st < 400 && res.headers.location) { res.destroy(); clearTimeout(timer); return (o.hops ?? 0) >= 4 ? bad(new Error("Too many redirects")) : ok(fetchPublic(new URL(res.headers.location, u).href, { ...o, hops: (o.hops ?? 0) + 1 })); }
      const parts: Buffer[] = []; let n = 0;
      res.on("data", (d: Buffer) => { n += d.length; if (n > max) r.destroy(new Error("The file is too large to check")); else parts.push(d); });
      res.on("end", () => { clearTimeout(timer); ok({ status: st, type: res.headers["content-type"] ?? "", body: Buffer.concat(parts), url: u.href }); }); res.on("error", (e) => { clearTimeout(timer); bad(e); });
    });
    const timer = setTimeout(() => r.destroy(new Error("The website took too long to answer")), ms);
    r.on("error", (e) => { clearTimeout(timer); bad(e); });
  });
}
/** Hash of what a reader would see, so rotating scripts, tokens and visitor counters in a page do not count as a change. The prefix names the method. */
export function contentHash(f: Pick<Fetched, "type" | "body">) {
  const h = createHash("sha256");
  return "v2:" + h.update(/html|text/.test(f.type) ? pageLines(f.body.toString("utf8")).join("\n") : f.body).digest("hex");
}
