import type { Stream } from "@/db/schema";
/** Which admission routes lead to a degree in Tamil Nadu. `main` is the usual way in, in order; `also` lists other exams that open more colleges. */
export type Routes = { main: string[]; also: string[]; note?: string };
type C = { slug: string; award: string; stream: Stream };
export function routesFor(c: C): Routes {
  if (c.award === "B.E." || c.award === "B.Tech.") return { main: ["tnea"], also: ["jee-main", "viteee"], note: "TNEA covers most engineering colleges in the state. JEE is for NITs, IIITs and IITs. Private universities run their own admission." };
  if (c.award === "B.Arch.") return { main: ["nata"], also: ["jee-main"], note: "After NATA, seats in Tamil Nadu are filled by counselling. Watch the TNEA website for the B.Arch. notice. Colleges can also tell you their own process." };
  if (c.slug === "mbbs" || c.slug === "bds") return { main: ["neet-ug", "tn-medical-counselling"], also: [] };
  if (c.slug === "bnys") return { main: ["tn-ayush-admission"], also: [], note: "BNYS uses your Class 12 marks. You do not need NEET." };
  if (["bsms", "bams", "bhms", "bums"].includes(c.slug)) return { main: ["neet-ug", "tn-ayush-admission"], also: [] };
  if (c.stream === "medical") return { main: ["tn-nursing-allied-health-admission"], also: [], note: "This route covers government-quota places. For management places, ask the college how to apply." };
  if (c.award === "B.Des.") return { main: [], also: [], note: "Each college or university runs its own admission for B.Des. Ask the college which test or portfolio it wants." };
  return { main: ["tngasa"], also: ["cuet-ug"], note: "TNGASA is for government arts and science colleges. Aided and private colleges take applications on their own websites, often soon after the results." };
}
export const BOARD_EXAM = "tn-class-12";

type College = { inTnea: boolean; tneaCode: string | null; streams: Stream[]; institutionType: string | null; name: string };
/** How a student gets into one college. `exams` are records to follow in order; `direct` means the college also takes its own applications. */
export type CollegeRoute = { exams: string[]; also: string[]; direct: boolean; why: string };
export function collegeRoute(c: College): CollegeRoute {
  const type = (c.institutionType ?? "").toLowerCase(), govt = /^(government$|state government|anna univ|central)/.test(type), arts = c.streams.includes("arts");
  if (c.inTnea) return { exams: ["tnea", ...(arts && type === "government" ? ["tngasa"] : [])], also: [], direct: !govt, why: `This college takes engineering students through TNEA, the state counselling.${c.tneaCode ? ` Its counselling code is ${c.tneaCode}. Write the code down, because you choose colleges by code.` : ""}${govt ? "" : " Private and aided colleges also fill some places themselves, called management places. Those can cost more, so compare the fees first."}` };
  if (/^central/.test(type)) return { exams: ["jee-main"], also: [], direct: false, why: "This is a central government institute. Its B.E. and B.Tech. seats are filled with JEE ranks, through one national counselling. IITs also need JEE Advanced after JEE Main." };
  if (/vellore institute of technology/i.test(c.name)) return { exams: ["viteee"], also: [], direct: true, why: "This university runs its own entrance exam for B.Tech. Its other degrees have a separate form on the university’s website." };
  if (/^(deemed|state private)/.test(type) || /deemed university/i.test(c.name)) return c.streams.includes("medical")
    ? { exams: ["neet-ug"], also: [], direct: true, why: "This is a deemed university. MBBS and BDS places need a NEET score and are filled by national counselling. For nursing, pharmacy and allied health, apply to the university itself." }
    : { exams: [], also: ["cuet-ug"], direct: true, why: "This is a university that runs its own admission. It does not fill its places through the state counselling. Some universities also use national exams, so check which ones it accepts." };
  if (c.streams.includes("medical")) return { exams: ["tn-medical-counselling", "tn-nursing-allied-health-admission", "tn-ayush-admission"], also: [], direct: type !== "government", why: `Government-quota places are filled by state counselling. MBBS and BDS need NEET. Nursing, pharmacy and allied health use Class 12 marks. Follow the one for your course.${type === "government" ? "" : " Private colleges also fill management places."}` };
  if (arts) return type === "government" ? { exams: ["tngasa"], also: [], direct: false, why: "This is a government arts and science college. One state application, called TNGASA, covers all of them. Your Class 12 marks decide your rank." }
    : { exams: [], also: [], direct: true, why: "This college takes its own applications. Forms usually open around the Class 12 results, and popular courses fill in the first weeks." };
  return { exams: [], also: ["tnea"], direct: true, why: "This college is not in the TNEA list we hold, so ask the college how it fills its places before you apply." };
}
/** General advice for applying to a college directly. It names no dates or fees, because each college sets its own. */
export const DIRECT_STEPS = [
  "Find the college’s own website and open its Admissions page. Type the address yourself or follow a link from an official list. Copies of college websites exist.",
  "Note the last date, the marks it asks for, and whether there is an entrance test or interview for your course.",
  "Ask the office for the full fee in writing: tuition, hostel, bus, exam and any other charge, for every year.",
  "Fill in the form with your name exactly as on your mark sheet. Keep a copy of the form and the payment receipt.",
  "Take your originals for checking only. Get a receipt if the college keeps any certificate.",
  "Pay only to the college’s own account, never to an agent. If you join another college through counselling later, ask about the refund rule before you pay.",
];
/** Papers nearly every admission office asks for. */
export const DIRECT_PAPERS = ["Class 10 and Class 12 mark sheets", "Transfer certificate", "Community certificate, if you claim a reserved place", "Aadhaar card", "Passport-size photos", "Income certificate, if you will ask for a scholarship"];
