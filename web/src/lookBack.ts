import type { Frame, Leaning } from "./think";

const MAX_LISTED = 3;
// Below this, "leaned most on" would overstate even the strongest word.
const STRONG_EFFECT = 0.2;

/** The question words that mattered most to an answer word, strongest first; null if none did. */
export function topLeanings(leanedOn: Frame["leaned_on"]): { heading: string; words: Leaning[] } | null {
  const words = [...leanedOn].sort((a, b) => b.effect - a.effect).slice(0, MAX_LISTED);
  if (!words[0]) return null;
  return { heading: words[0].effect >= STRONG_EFFECT ? "Leaned most on" : "Leaned a little on", words };
}
