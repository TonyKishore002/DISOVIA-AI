import type { Stream } from "@/db/schema";
/** The three streams students choose between, and what we say about each. Rules here repeat the sources shown on the linked exam pages. */
export const PATHS: Record<Stream, { name: string; title: string; lead: string; clip: string; suits: string; routes: { name: string; text: string; href: string }[]; groups: string }> = {
  engineering: { name: "Engineering", title: "Engineering and technology", lead: "Use maths and science to design things people rely on, from bridges and machines to software and medicines.", clip: "engineering", suits: "You like maths and physics, you enjoy finding out how things work, and you keep going when the first try fails.", groups: "Maths, Physics and Chemistry in Class 12",
    routes: [{ name: "Tamil Nadu counselling (TNEA)", text: "One counselling for most engineering colleges in the state. Your rank comes from your Class 12 marks. There is no entrance exam.", href: "/exams/tnea" }, { name: "JEE Main and Advanced", text: "National exams for NITs, IIITs and IITs.", href: "/exams/jee-main" }, { name: "Architecture (NATA)", text: "An aptitude test for B.Arch.", href: "/exams/nata" }] },
  medical: { name: "Medical", title: "Medicine and health sciences", lead: "Look after people’s health as a doctor, dentist, nurse, pharmacist, therapist or one of many hospital specialists.", clip: "medical", suits: "You care about people, you enjoy biology, and you stay steady under pressure. The study is long and the work can be demanding.", groups: "Physics, Chemistry and Biology in Class 12",
    routes: [{ name: "MBBS and BDS, through NEET", text: "Your NEET (UG) marks decide your rank in the state counselling.", href: "/exams/tn-medical-counselling" }, { name: "Siddha, Ayurveda and other AYUSH degrees", text: "A separate state counselling run by the Directorate of Indian Medicine and Homoeopathy.", href: "/exams/tn-ayush-admission" }, { name: "Nursing, pharmacy and allied health, without NEET", text: "State counselling uses your Class 12 marks. Many students do not know that these routes exist.", href: "/exams/tn-nursing-allied-health-admission" }] },
  arts: { name: "Arts and science", title: "Arts, science and commerce", lead: "Go deep into a subject you love, or prepare for business, teaching, media, research and public service.", clip: "arts", suits: "You have a favourite subject, you like reading, analysing, creating or working with people, and you want to keep your options open.", groups: "Any Class 12 group. Some degrees ask for certain subjects",
    routes: [{ name: "Government colleges (TNGASA)", text: "One online application for government arts and science colleges. Ranks come from Class 12 marks. There is no entrance exam.", href: "/exams/tngasa" }, { name: "Aided and private colleges", text: "Most take applications themselves. Check the college’s own website soon after your results.", href: "/colleges?stream=arts" }, { name: "Central universities (CUET)", text: "A common test used by central and some other universities.", href: "/exams/cuet-ug" }] },
};
export const STREAM_KEYS = Object.keys(PATHS) as Stream[];
export const isStream = (s: unknown): s is Stream => typeof s === "string" && s in PATHS;
export const fmtYears = (y: number | null | undefined) => (y ? `${Math.floor(y) || ""}${y % 1 ? "½" : ""} ${y === 1 ? "year" : "years"}` : null);

/** The guided journey. Every page belongs to one of these stages, so a student always knows where they are. */
export const STAGES = [
  { key: "self", name: "Know yourself", href: "/assessment", match: ["/assessment", "/profile"], next: "" },
  { key: "careers", name: "Careers that fit", href: "/careers", match: ["/careers"], next: "Open the careers that came up for you, read about a working day, and save the ones you can picture yourself doing." },
  { key: "courses", name: "Choose a course", href: "/courses", match: ["/courses", "/streams"], next: "See which degrees lead to the careers you like, what you would study and who can apply." },
  { key: "colleges", name: "Shortlist colleges", href: "/colleges", match: ["/colleges"], next: "Find colleges that teach your course, compare them side by side and save a shortlist." },
  { key: "plan", name: "Apply", href: "/apply", match: ["/apply", "/exams", "/scholarships"], next: "See exactly how to apply for your courses: the forms, exams, papers, fees and dates, in order." },
] as const;
export type StageKey = (typeof STAGES)[number]["key"];
