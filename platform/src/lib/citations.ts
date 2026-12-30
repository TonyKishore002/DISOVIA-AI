/** Keeps a link only if one of our lookups returned it. Anything else becomes plain text, so a made-up address never reaches a student. */
export function cleanAnswer(text: string, allowed: Set<string>) {
  const kept: string[] = [];
  const held = text.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => {
    if (!allowed.has(url)) return label;
    kept.push(`[${label}](${url})`); return `\u0000${kept.length - 1}\u0000`;
  });
  return held.replace(/https?:\/\/[^\s)\]>\u0000]+/g, (u) => { const bare = u.replace(/[.,;:!?]+$/, ""); return allowed.has(bare) ? u : "(link removed)"; }).replace(/\u0000(\d+)\u0000/g, (_, i: string) => kept[Number(i)]).trim();
}
