import { sql } from "drizzle-orm";
import { boolean, date, doublePrecision, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/* ---------- people ---------- */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<"student" | "admin">().notNull().default("student"),
  status: text("status").$type<"active" | "suspended">().notNull().default("active"),
  aiConsentAt: timestamp("ai_consent_at", { withTimezone: true }),
  createdAt: createdAt(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
}, (t) => [uniqueIndex("users_email_idx").on(sql`lower(${t.email})`)]);

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const passwordResets = pgTable("password_resets", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

export type SubjectMark = { subject: string; mark: number; outOf: number };
export const studentProfiles = pgTable("student_profiles", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  educationLevel: text("education_level"),
  board: text("board"),
  stream: text("stream"),
  passingYear: integer("passing_year"),
  overallPercent: doublePrecision("overall_percent"),
  marks: jsonb("marks").$type<SubjectMark[]>().notNull().default([]),
  favouriteSubjects: jsonb("favourite_subjects").$type<string[]>().notNull().default([]),
  interests: jsonb("interests").$type<string[]>().notNull().default([]),
  ambition: text("ambition"),
  preferredCourses: jsonb("preferred_courses").$type<string[]>().notNull().default([]),
  preferredDistricts: jsonb("preferred_districts").$type<string[]>().notNull().default([]),
  budgetPerYear: integer("budget_per_year"),
  updatedAt: updatedAt(),
});

/** Optional eligibility details. `payload` is AES-256-GCM ciphertext; nothing here is readable in the database. */
export const sensitiveProfiles = pgTable("sensitive_profiles", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  payload: text("payload").notNull(),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull(),
  shareWithAi: boolean("share_with_ai").notNull().default(false),
  updatedAt: updatedAt(),
});

/* ---------- provenance ---------- */
export const sources = pgTable("sources", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  publisher: text("publisher").notNull(),
  url: text("url").notNull(),
  kind: text("kind").notNull().default("web page"),
  retrievedAt: date("retrieved_at"),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  lastStatus: integer("last_status"),
  lastError: text("last_error"),
  contentHash: text("content_hash"),
  /** The words on the page at the last check, so the next check can say what is new. */
  snapshot: text("snapshot"),
  changed: boolean("changed").notNull().default(false),
  verifiedBy: integer("verified_by").references(() => users.id, { onDelete: "set null" }),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type EntityType = "college" | "course" | "career" | "scholarship" | "exam";
export type FactStatus = "official_source" | "admin_verified" | "editorial" | "unverified" | "outdated";
export const factSources = pgTable("fact_sources", {
  id: serial("id").primaryKey(),
  entityType: text("entity_type").$type<EntityType>().notNull(),
  entityId: integer("entity_id").notNull(),
  field: text("field").notNull(),
  sourceId: integer("source_id").references(() => sources.id, { onDelete: "set null" }),
  status: text("status").$type<FactStatus>().notNull(),
  retrievedAt: date("retrieved_at"),
  verifiedBy: integer("verified_by").references(() => users.id, { onDelete: "set null" }),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  note: text("note"),
}, (t) => [uniqueIndex("fact_unique").on(t.entityType, t.entityId, t.field, t.sourceId), index("fact_status_idx").on(t.status)]);

/* ---------- catalogue ---------- */
export type Stream = "engineering" | "medical" | "arts";
/** `category` is the NIRF list; older rows have none and are all from the Engineering list. */
export type Nirf = { rank: string; category?: string; score: number | null; year: number; source: string; note?: string };
export const colleges = pgTable("colleges", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  officialName: text("official_name").notNull(),
  address: text("address"),
  district: text("district"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  website: text("website"),
  tneaCode: text("tnea_code"),
  aicteId: text("aicte_id"),
  category: text("category"),
  institutionType: text("institution_type"),
  affiliation: text("affiliation"),
  autonomous: boolean("autonomous"),
  womenOnly: boolean("women_only"),
  inTnea: boolean("in_tnea").notNull().default(false),
  ugIntake: integer("ug_intake"),
  ugAdmitted: integer("ug_admitted"),
  nirf: jsonb("nirf").$type<Nirf | null>(),
  accreditation: text("accreditation"),
  facilities: text("facilities"),
  admissionNotes: text("admission_notes"),
  streams: jsonb("streams").$type<Stream[]>().notNull().default(["engineering"]),
  searchText: text("search_text").notNull(),
  published: boolean("published").notNull().default(true),
  updatedAt: updatedAt(),
}, (t) => [index("colleges_district_idx").on(t.district), index("colleges_name_idx").on(t.name)]);

export type Semester = { semester: number; subjects: { code: string | null; name: string; type?: string | null; ltp?: string | null; credits: string | null }[] };
export const courses = pgTable("courses", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  officialName: text("official_name"),
  award: text("award").notNull(),
  field: text("field").notNull(),
  stream: text("stream").$type<Stream>().notNull().default("engineering"),
  description: text("description").notNull(),
  helpfulSubjects: jsonb("helpful_subjects").$type<string[]>().notNull().default([]),
  durationYears: doublePrecision("duration_years"),
  eligibility: jsonb("eligibility").$type<string[] | null>(),
  curriculum: jsonb("curriculum").$type<Semester[]>().notNull().default([]),
  syllabusUrl: text("syllabus_url"),
  note: text("note"),
  /** What the degree is useful for, where people work with it, and what they can study next. */
  purpose: text("purpose"),
  workplaces: jsonb("workplaces").$type<string[] | null>(),
  further: text("further"),
  published: boolean("published").notNull().default(true),
  updatedAt: updatedAt(),
});

export const collegeProgrammes = pgTable("college_programmes", {
  id: serial("id").primaryKey(),
  collegeId: integer("college_id").notNull().references(() => colleges.id, { onDelete: "cascade" }),
  courseId: integer("course_id").references(() => courses.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  intake: integer("intake"),
  mode: text("mode"),
  shift: text("shift"),
  academicYear: text("academic_year").notNull(),
  sourceId: integer("source_id").references(() => sources.id, { onDelete: "set null" }),
}, (t) => [index("cp_college_idx").on(t.collegeId), index("cp_course_idx").on(t.courseId)]);

export const collegeFees = pgTable("college_fees", {
  id: serial("id").primaryKey(),
  collegeId: integer("college_id").notNull().references(() => colleges.id, { onDelete: "cascade" }),
  programme: text("programme").notNull(),
  category: text("category").notNull(),
  perYear: integer("per_year").notNull(),
  firstPayment: integer("first_payment"),
  academicYear: text("academic_year").notNull(),
  note: text("note"),
  sourceId: integer("source_id").references(() => sources.id, { onDelete: "set null" }),
  status: text("status").$type<FactStatus>().notNull().default("official_source"),
}, (t) => [index("fees_college_idx").on(t.collegeId)]);

/** Past closing ranks/marks. Empty until an admin imports an official file. */
export const cutoffs = pgTable("cutoffs", {
  id: serial("id").primaryKey(),
  collegeId: integer("college_id").notNull().references(() => colleges.id, { onDelete: "cascade" }),
  branch: text("branch").notNull(),
  community: text("community").notNull(),
  year: integer("year").notNull(),
  closingMark: doublePrecision("closing_mark").notNull(),
  sourceId: integer("source_id").references(() => sources.id, { onDelete: "set null" }),
}, (t) => [uniqueIndex("cutoff_unique").on(t.collegeId, t.branch, t.community, t.year)]);

export type Riasec = Record<"R" | "I" | "A" | "S" | "E" | "C", number>;
export const careers = pgTable("careers", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  field: text("field").notNull(),
  summary: text("summary").notNull(),
  dayToDay: text("day_to_day").notNull(),
  entryRoutes: jsonb("entry_routes").$type<string[]>().notNull(),
  progression: jsonb("progression").$type<string[]>().notNull(),
  subjects: jsonb("subjects").$type<string[]>().notNull(),
  strengths: jsonb("strengths").$type<string[]>().notNull(),
  prefs: jsonb("prefs").$type<{ people: number; outdoors: number; structure: number }>().notNull(),
  riasec: jsonb("riasec").$type<Riasec>().notNull(),
  onetCode: text("onet_code").notNull(),
  onetTitle: text("onet_title").notNull(),
  skills: jsonb("skills").$type<string[]>().notNull(),
  tasks: jsonb("tasks").$type<string[]>().notNull(),
  links: jsonb("links").$type<{ label: string; url: string }[]>().notNull(),
  published: boolean("published").notNull().default(true),
  updatedAt: updatedAt(),
});
export const careerCourses = pgTable("career_courses", {
  careerId: integer("career_id").notNull().references(() => careers.id, { onDelete: "cascade" }),
  courseId: integer("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
  rank: integer("rank").notNull(),
}, (t) => [primaryKey({ columns: [t.careerId, t.courseId] })]);

export type ScholarshipRules = {
  gender?: "female" | "male"; incomeMax?: number; communities?: string[]; disability?: boolean; firstGraduate?: boolean; govtSchool?: boolean;
  hardship?: boolean; percentile80?: boolean; aicte?: boolean; tnea?: boolean; notifiedInstitution?: boolean;
  /** Conditions only the student can check, in words. */
  other?: string[]; minPercent?: number;
};
export type ScholarshipKind = "central" | "state" | "trust" | "loan";
/** How the website reads the current dates by itself: the National Scholarship Portal list, a Buddy4Study page, or a sentence on an official page. */
export type Reader = { type: "nsp"; title: string } | { type: "b4s"; url: string; match: string } | { type: "phrase"; url: string; phrase: string };
export const scholarships = pgTable("scholarships", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  provider: text("provider").notNull(),
  summary: text("summary").notNull(),
  benefit: text("benefit").notNull(),
  eligibility: jsonb("eligibility").$type<string[]>().notNull(),
  rules: jsonb("rules").$type<ScholarshipRules>().notNull().default({}),
  documents: jsonb("documents").$type<string[] | null>(),
  mode: text("mode").$type<"window" | "admission" | "ongoing">().notNull(),
  opensOn: date("opens_on"),
  closesOn: date("closes_on"),
  applyUrl: text("apply_url").notNull(),
  kind: text("kind").$type<ScholarshipKind>().notNull().default("central"),
  /** Empty means every stream. */
  streams: jsonb("streams").$type<Stream[]>().notNull().default([]),
  purpose: text("purpose"),
  steps: jsonb("steps").$type<string[] | null>(),
  dateNote: text("date_note"),
  reader: jsonb("reader").$type<Reader | null>(),
  /** When the website last read the dates by itself. */
  checkedAt: timestamp("checked_at", { withTimezone: true }),
  published: boolean("published").notNull().default(true),
  updatedAt: updatedAt(),
});

export type ExamEvent = { label: string; start: string; end: string; type: "apply" | "late" | "exam" };
export const exams = pgTable("exams", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  body: text("body").notNull(),
  kind: text("kind").notNull(),
  cycle: text("cycle").notNull(),
  summary: text("summary").notNull(),
  eligibility: jsonb("eligibility").$type<string[] | null>(),
  pattern: jsonb("pattern").$type<string[] | null>(),
  syllabus: jsonb("syllabus").$type<string[] | null>(),
  syllabusUrl: text("syllabus_url"),
  fee: text("fee"),
  events: jsonb("events").$type<ExamEvent[]>().notNull().default([]),
  fields: jsonb("fields").$type<string[]>().notNull().default([]),
  /** How to apply, in order, and the papers to keep ready. */
  steps: jsonb("steps").$type<string[] | null>(),
  documents: jsonb("documents").$type<string[] | null>(),
  purpose: text("purpose"),
  /** Dates of the cycle before this one. Shown as a guide until the new dates are announced. */
  lastCycle: jsonb("last_cycle").$type<ExamEvent[]>().notNull().default([]),
  note: text("note"),
  officialUrl: text("official_url").notNull(),
  published: boolean("published").notNull().default(true),
  updatedAt: updatedAt(),
});

/* ---------- student activity ---------- */
export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  collegeId: integer("college_id").notNull().references(() => colleges.id, { onDelete: "cascade" }),
  relation: text("relation").notNull(),
  rating: integer("rating").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  status: text("status").$type<"pending" | "approved" | "rejected">().notNull().default("pending"),
  moderationNote: text("moderation_note"),
  moderatedBy: integer("moderated_by").references(() => users.id, { onDelete: "set null" }),
  moderatedAt: timestamp("moderated_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("review_once").on(t.userId, t.collegeId), index("review_status_idx").on(t.status)]);

export const reviewReports = pgTable("review_reports", {
  id: serial("id").primaryKey(),
  reviewId: integer("review_id").notNull().references(() => reviews.id, { onDelete: "cascade" }),
  reporterId: integer("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("report_once").on(t.reviewId, t.reporterId)]);

export const savedItems = pgTable("saved_items", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  entityType: text("entity_type").$type<EntityType>().notNull(),
  entityId: integer("entity_id").notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.entityType, t.entityId] })]);

export const assessments = pgTable("assessments", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  answers: jsonb("answers").$type<Record<string, unknown>>().notNull(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  createdAt: createdAt(),
}, (t) => [index("assess_user_idx").on(t.userId)]);

export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  assessmentId: integer("assessment_id").references(() => assessments.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("conv_user_idx").on(t.userId)]);

export type Citation = { title: string; url: string; external: boolean };
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").$type<"user" | "assistant">().notNull(),
  content: text("content").notNull(),
  mode: text("mode").$type<"ai" | "lookup" | "error">().notNull().default("ai"),
  citations: jsonb("citations").$type<Citation[]>().notNull().default([]),
  createdAt: createdAt(),
}, (t) => [index("msg_conv_idx").on(t.conversationId)]);

/** Written guidance from the AI, kept so a page does not ask again. `contextHash` shows when the student's details have changed since. */
export const aiReports = pgTable("ai_reports", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  contextHash: text("context_hash").notNull(),
  content: jsonb("content").$type<Record<string, unknown>>().notNull(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("ai_report_once").on(t.userId, t.key)]);

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  href: text("href"),
  dueOn: date("due_on"),
  doneAt: timestamp("done_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("tasks_user_idx").on(t.userId)]);

/* ---------- live updates ---------- */
/** Everything the website noticed by itself. "applied" is already on the page; "review" waits for an administrator. */
export type UpdateKind = "dates" | "scheme" | "page";
export type UpdateStatus = "applied" | "review" | "dismissed" | "undone";
export const dataUpdates = pgTable("data_updates", {
  id: serial("id").primaryKey(),
  kind: text("kind").$type<UpdateKind>().notNull(),
  status: text("status").$type<UpdateStatus>().notNull(),
  sourceId: integer("source_id").references(() => sources.id, { onDelete: "cascade" }),
  entityType: text("entity_type").$type<EntityType>(),
  entityId: integer("entity_id"),
  title: text("title").notNull(),
  /** Words copied from the official page. */
  quotes: jsonb("quotes").$type<string[]>().notNull().default([]),
  before: jsonb("before").$type<Record<string, unknown> | null>(),
  after: jsonb("after").$type<Record<string, unknown> | null>(),
  url: text("url").notNull(),
  by: text("by").$type<"reader" | "ai">().notNull().default("reader"),
  decidedBy: integer("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("updates_when_idx").on(t.createdAt), index("updates_entity_idx").on(t.entityType, t.entityId)]);

/* ---------- operations ---------- */
export const corrections = pgTable("corrections", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  entityType: text("entity_type").$type<EntityType>().notNull(),
  entityId: integer("entity_id").notNull(),
  message: text("message").notNull(),
  evidenceUrl: text("evidence_url"),
  status: text("status").$type<"open" | "accepted" | "rejected">().notNull().default("open"),
  createdAt: createdAt(),
});
/** Site settings. Secret values are AES-256-GCM ciphertext and are never sent to a browser. */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedBy: integer("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  target: text("target").notNull(),
  detail: jsonb("detail").$type<Record<string, unknown> | null>(),
  createdAt: createdAt(),
});
export const subscribers = pgTable("subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  interest: text("interest"),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
});
