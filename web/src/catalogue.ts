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

/** The two models a visitor can watch. */
export const MODELS = {
  "270m": { name: "Small model", fullName: "Gemma 3 270M", layerCount: 18 },
  "1b": { name: "Bigger model", fullName: "Gemma 3 1B", layerCount: 26 },
} as const;

export type ModelId = keyof typeof MODELS;

/**
 * The layers we can read, earliest first. No layer number appears in both models. Their colours are
 * the only colour on the page: soft, but saturated enough that a lit dot reads as its depth.
 */
export const DEPTHS: readonly { name: string; color: string; layers: Record<ModelId, number> }[] = [
  { name: "Early", color: "#77cfb2", layers: { "270m": 5, "1b": 7 } },
  { name: "Middle", color: "#779dcf", layers: { "270m": 9, "1b": 13 } },
  { name: "Late", color: "#8a77cf", layers: { "270m": 12, "1b": 17 } },
  { name: "Final", color: "#cf9577", layers: { "270m": 15, "1b": 22 } },
];

/** Position in `DEPTHS` of a layer of either model. */
export const depthStage = (layer: number) =>
  DEPTHS.findIndex((depth) => Object.values(depth.layers).includes(layer));

export const conceptKey = (concept: ConceptRef) => `${concept.layer}:${concept.index}`;

export const depthName = (layer: number) => DEPTHS[depthStage(layer)]?.name ?? `Layer ${layer}`;

const loaded = new Map<ModelId, Catalogue>();

/** Each map is about 2 MB, so it is fetched when first needed and then kept. */
export async function loadCatalogue(model: ModelId): Promise<Catalogue> {
  const known = loaded.get(model);
  if (known) return known;
  const response = await fetch(`/catalogue-${model}.json`);
  if (!response.ok) {
    throw new Error(
      `Loading the concept map of ${MODELS[model].fullName} failed with status ${response.status}`,
    );
  }
  const catalogue: Catalogue = await response.json();
  loaded.set(model, catalogue);
  return catalogue;
}
