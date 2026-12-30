import { z } from "zod";
import { BOARDS, COMMUNITIES, DISTRICTS, EDUCATION_LEVELS, INTERESTS, STREAMS, SUBJECTS } from "./constants";
import { DAYS, PICK, STRENGTHS, WORK, YEARS } from "./assessment";

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const text = (max: number) => z.string().trim().max(max, `Please keep this under ${max} characters`);
export const email = z.email("Enter a valid email address").max(200).transform((s) => s.trim().toLowerCase());
const COMMON = ["password", "123456", "qwerty", "disovia", "letmein", "welcome", "iloveyou", "tamilnadu"];
export const password = z.string().min(10, "Use at least 10 characters").max(200).refine((p) => !COMMON.some((c) => p.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/\d+$/, "") === c) && new Set(p).size > 4, "This password is too easy to guess");
export const registerBody = z.object({ name: text(80).min(1, "Enter your name"), email, password, agree: z.literal(true, "Please agree before you create an account") });
export const loginBody = z.object({ email, password: z.string().min(1, "Enter your password").max(200) });

const nullable = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === "" || v === undefined ? null : v), s.nullable());
export const profileBody = z.object({
  educationLevel: nullable(z.enum(keys(EDUCATION_LEVELS))), board: nullable(z.enum(keys(BOARDS))), stream: nullable(z.enum(keys(STREAMS))),
  passingYear: nullable(z.coerce.number().int().min(1990, "Check the year").max(2040, "Check the year")),
  overallPercent: nullable(z.coerce.number("Enter a number").min(0, "Between 0 and 100").max(100, "Between 0 and 100")),
  marks: z.array(z.object({ subject: z.enum(keys(SUBJECTS)), mark: z.coerce.number("Enter a number").min(0, "Cannot be below 0"), outOf: z.coerce.number("Enter a number").min(1).max(1000) }).refine((m) => m.mark <= m.outOf, { message: "The mark is higher than the maximum", path: ["mark"] })).max(12).refine((a) => new Set(a.map((m) => m.subject)).size === a.length, "Each subject can appear once"),
  favouriteSubjects: z.array(z.enum(keys(SUBJECTS))).max(6), interests: z.array(z.enum(INTERESTS as [string, ...string[]])).max(10), ambition: nullable(text(400)),
  preferredCourses: z.array(z.string().regex(/^[a-z0-9-]{1,90}$/)).max(8), preferredDistricts: z.array(z.enum(DISTRICTS as [string, ...string[]])).max(8),
  budgetPerYear: nullable(z.coerce.number("Enter a number").int().min(0).max(10_000_000)),
});
export type ProfileBody = z.infer<typeof profileBody>;
const yn = z.boolean().optional();
export const sensitiveBody = z.object({
  consent: z.literal(true, "Please confirm that you want us to store this"), shareWithAi: z.boolean(),
  data: z.object({ community: z.enum(keys(COMMUNITIES)).optional(), familyIncome: z.coerce.number("Enter a number").int().min(0).max(100_000_000).optional(), gender: z.enum(["female", "male", "other"]).optional(), firstGraduate: yn, govtSchool: yn, disability: yn, hardship: yn }),
});
const once = (a: string[]) => new Set(a).size === a.length;
export const answersBody = z.object({
  work: z.array(z.enum(WORK.map((w) => w.id) as [string, ...string[]])).min(PICK.workMin, "Choose at least two kinds of work").max(PICK.workMax, "Choose up to four kinds of work").refine(once, "Each kind of work can appear once"),
  strengths: z.array(z.enum(keys(STRENGTHS))).min(1, "Choose at least one strength").max(PICK.strengths, "Choose up to three strengths").refine(once, "Each strength can appear once"),
  day: z.enum(keys(DAYS), "Choose a working day"), years: z.enum(keys(YEARS), "Choose how long you would like to study"), ambition: text(200).optional(),
  first: z.string().regex(/^[a-z0-9-]{1,90}$/).optional(), reflections: z.array(z.object({ q: text(300), a: text(200) })).max(3).optional(),
});
export const entityType = z.enum(["college", "course", "career", "scholarship", "exam"]);
const letters = (s: string) => s.length > 3 && s.replace(/[^A-Z]/g, "").length / s.length > 0.7;
export const reviewBody = z.object({
  collegeId: z.number().int().positive(), relation: z.enum(["Current student", "Graduate", "Former student"], "Choose how you know this college"), rating: z.number("Choose a rating").int().min(1, "Choose a rating").max(5),
  title: text(100).min(4, "Add a short title"), body: text(3000).min(60, "Please write at least 60 characters, so others learn something useful").refine((s) => !letters(s), "Please do not write everything in capitals"),
  honest: z.literal(true, "Please confirm that this is your own experience"),
});
export const REPORT_REASONS = ["Not a genuine student", "Abusive or hateful", "Contains private information", "Advertising or spam", "False information"] as const;
export const httpsUrl = z.url("Enter a full web address").refine((u) => u.startsWith("https://") || u.startsWith("http://"), "Use a web address that starts with https://").max(600);
