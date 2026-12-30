import type { ExamEvent } from "@/db/schema";

export type WindowStatus = "open" | "closing" | "upcoming" | "closed" | "admission" | "ongoing" | "unknown";
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function scholarshipStatus(s: { mode: string; opensOn: string | null; closesOn: string | null }, today: string): { status: WindowStatus; daysLeft?: number } {
  if (s.mode === "ongoing") return { status: "ongoing" };
  if (s.mode === "admission") return { status: "admission" };
  if (s.closesOn && s.closesOn < today) return { status: "closed" };
  if (s.opensOn && s.opensOn > today) return { status: "upcoming" };
  if (!s.closesOn) return { status: "unknown" };
  const left = days(today, s.closesOn);
  return { status: left <= 14 ? "closing" : "open", daysLeft: left };
}

export const eventStatus = (e: ExamEvent, today: string): "past" | "now" | "next" => e.end < today ? "past" : e.start > today ? "next" : "now";

export function examStatus(events: ExamEvent[], today: string): { status: "unknown" | "over" | "apply" | "scheduled"; next?: ExamEvent; daysToNext?: number } {
  if (!events.length) return { status: "unknown" };
  const live = events.filter((e) => e.end >= today).sort((a, b) => a.start.localeCompare(b.start));
  if (!live.length) return { status: "over" };
  const applying = live.find((e) => e.type !== "exam" && e.start <= today);
  const next = applying ?? live[0];
  return { status: applying ? "apply" : "scheduled", next, daysToNext: Math.max(0, days(today, applying ? next.end : next.start)) };
}
