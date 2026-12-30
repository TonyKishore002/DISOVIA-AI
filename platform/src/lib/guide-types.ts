import type { Stream } from "@/db/schema";
export type Report = { headline: string; summary: string; strengths: { name: string; evidence: string }[]; careers: { slug: string; id: number; title: string; field: string; why: string; challenge: string; try_this: string }[]; streams: { stream: Stream; fit: "strong" | "possible" | "less_likely"; why: string }[]; questions: string[] };
export type Fit = { verdict: "strong" | "partly" | "stretch"; summary: string; for_you: string[]; watch_out: string[]; next_step: string };
export type Compare = { summary: string; options: { slug: string; choose_if: string; think_about: string }[]; question: string };
export type Plan = { message: string; steps: { title: string; why: string; when: "this_week" | "this_month" | "later"; page: string }[] };
export type GuideResult = { content: Report | Fit | Compare | Plan; at: string; stale: boolean };
