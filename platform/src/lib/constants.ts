export const SUBJECTS = {
  maths: "Mathematics", physics: "Physics", chemistry: "Chemistry", biology: "Biology", computer: "Computer Science", english: "English", tamil: "Tamil",
  commerce: "Commerce or Accountancy", economics: "Economics", social: "History, Geography or Civics", arts: "Art or Drawing",
} as const;
export type SubjectKey = keyof typeof SUBJECTS;
export const SUBJECT_KEYS = Object.keys(SUBJECTS) as SubjectKey[];

export const EDUCATION_LEVELS = { class10: "In or finished Class 10", class11: "In Class 11", class12: "In Class 12", completed12: "Finished Class 12", diploma: "Doing or finished a diploma", degree: "Doing or finished a degree" } as const;
export const BOARDS = { state: "Tamil Nadu State Board", cbse: "CBSE", cisce: "CISCE (ISC)", other: "Another board" } as const;
export const STREAMS = { pcmb: "Maths, Physics, Chemistry, Biology", pcmc: "Maths, Physics, Chemistry, Computer Science", pcb: "Physics, Chemistry, Biology (no Maths)", commerce: "Commerce", arts: "Arts and Humanities", vocational: "Vocational", undecided: "Not chosen yet" } as const;
export const INTERESTS = ["Building and fixing things", "Science experiments", "Coding and technology", "Drawing and design", "Writing and storytelling", "Music, dance or theatre", "Helping people", "Teaching others", "Leading a team", "Business and money", "Nature and animals", "Sport and fitness", "Puzzles and maths", "Law and public affairs", "Health and medicine", "Food and cooking"];
export const DISTRICTS = ["Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore", "Dharmapuri", "Dindigul", "Erode", "Kallakurichi", "Kancheepuram", "Kanniyakumari", "Karur", "Krishnagiri", "Madurai", "Mayiladuthurai", "Nagapattinam", "Namakkal", "Perambalur", "Pudukkottai", "Ramanathapuram", "Ranipet", "Salem", "Sivagangai", "Tenkasi", "Thanjavur", "The Nilgiris", "Theni", "Thiruvallur", "Thiruvannamalai", "Thiruvarur", "Thoothukudi", "Tiruchirappalli", "Tirunelveli", "Tirupathur", "Tiruppur", "Vellore", "Viluppuram", "Virudhunagar"];
export const COMMUNITIES = { OC: "OC (General)", BC: "BC", BCM: "BC (Muslim)", MBC: "MBC", DNC: "DNC", SC: "SC", SCA: "SC (Arunthathiyar)", ST: "ST" } as const;
export type Community = keyof typeof COMMUNITIES;
export const UNAVAILABLE = "Information unavailable";

/** Today in Tamil Nadu as YYYY-MM-DD, whatever the server's clock zone. */
export const todayIST = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
export const fmtDate = (d: string | Date | null | undefined) => d ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(typeof d === "string" && d.length === 10 ? new Date(d + "T12:00:00+05:30") : new Date(d)) : UNAVAILABLE;
export const fmtINR = (n: number) => "₹" + new Intl.NumberFormat("en-IN").format(n);
