import { getDb } from "@/db/client";
import { assessments } from "@/db/schema";
import { assess } from "@/lib/assessment";
import { api } from "@/lib/server/api";
import { getProfile } from "@/lib/server/profile";
import { careerInputs } from "@/lib/server/recommend";
import { answersBody } from "@/lib/validation";
export const POST = api({ auth: "user", body: answersBody, limit: { name: "assessment", max: 30, seconds: 3600 } }, async ({ user, body }) => {
  const [p, list] = await Promise.all([getProfile(user.id), careerInputs()]);
  const result = assess(body, { favouriteSubjects: p.favouriteSubjects, marks: p.marks, stream: p.stream }, list);
  const [row] = await (await getDb()).insert(assessments).values({ userId: user.id, answers: body as never, result: result as never }).returning({ id: assessments.id });
  return { id: row.id };
});
