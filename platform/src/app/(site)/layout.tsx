import { Journey, Onward } from "@/components/journey";
import { journeyDone } from "@/lib/server/queries";
import { getUser } from "@/lib/server/session";
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const u = await getUser(), j = u?.role === "student" ? await journeyDone(u.id) : { done: [], latest: null };
  return <div className="page wrap"><Journey done={j.done} />{children}<Onward done={j.done} latest={j.latest} /></div>;
}
