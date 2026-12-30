/** Prepares the embedded database when the server starts, so the first visitor does not wait for it, and starts the timer that keeps the data current. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getDb } = await import("@/db/client");
  await getDb().catch((e) => console.error("The database could not be prepared:", e));
  (await import("@/lib/server/live")).startTimer();
}
