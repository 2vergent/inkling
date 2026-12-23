import type { Concept } from "./catalogue";

const MAX_RESULTS = 8;

/** Best label matches first: the exact label, then labels starting with it, whole words, any part. */
export function searchConcepts(concepts: Concept[], query: string): Concept[] {
  const wanted = query.trim().toLowerCase();
  if (wanted.length < 2) return [];
  const best = new Map<string, { concept: Concept; rank: number }>();
  for (const concept of concepts) {
    const label = concept.label.toLowerCase();
    const at = label.indexOf(wanted);
    // Many concepts share a label; one of each leaves room for different ideas.
    if (at < 0 || best.has(label)) continue;
    const words = ` ${label.replace(/[^\p{L}\p{N}]+/gu, " ")} `;
    const rank =
      label === wanted ? 0 : words.includes(` ${wanted} `) ? (at === 0 ? 1 : 2) : at === 0 ? 3 : 4;
    best.set(label, { concept, rank });
  }
  return [...best.values()]
    .sort((a, b) => a.rank - b.rank || a.concept.label.length - b.concept.label.length)
    .slice(0, MAX_RESULTS)
    .map(({ concept }) => concept);
}
