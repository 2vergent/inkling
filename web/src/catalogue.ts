export interface ConceptRef {
  layer: number;
  index: number;
}

export interface Concept extends ConceptRef {
  label: string;
  region: number;
  at: [number, number, number];
}

export interface Catalogue {
  regions: string[];
  concepts: Concept[];
}

/** Where the visitor has zoomed to: a region, or a concept inside it. */
export interface Focus {
  region: number;
  concept: Concept | null;
}

export const DEPTHS = [
  { layer: 5, name: "Early", color: "#5dcaa5" },
  { layer: 9, name: "Middle", color: "#85b7eb" },
  { layer: 12, name: "Late", color: "#c0b4ff" },
  { layer: 15, name: "Final", color: "#f0997b" },
] as const;

export const conceptKey = (concept: ConceptRef) => `${concept.layer}:${concept.index}`;

export const depthName = (layer: number) =>
  DEPTHS.find((depth) => depth.layer === layer)?.name ?? `Layer ${layer}`;

export async function loadCatalogue(): Promise<Catalogue> {
  const response = await fetch("/catalogue.json");
  if (!response.ok) {
    throw new Error(`Loading the concept map failed with status ${response.status}`);
  }
  return response.json();
}
