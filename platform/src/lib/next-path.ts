/** Only a path on this site is followed after sign-in, never another website. */
export const safeNext = (n: unknown) => typeof n === "string" && /^\/(?![/\\])[\w\-/?=&%.,+]*$/.test(n) && !n.startsWith("/api/") ? n : null;
