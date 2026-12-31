"""Builds web/public/catalogue-<model>.json: every usable concept with its label, statistics and 3D position.

Position comes from the meaning of the label, so nearby dots mean similar things.
Run after scripts.build_examples and scripts.find_chat_noise: python -m scripts.build_catalogue [270m | 1b]
"""

import gzip
import json
import sqlite3
import sys
from concurrent.futures import ProcessPoolExecutor
from itertools import repeat
from pathlib import Path

import numpy as np

from inkling.assets import EXAMPLES_PATH, MODELS, StudiedModel
from scripts.region_names import REGION_NAMES

# Concepts firing on more than this share of tokens are formatting or grammar noise.
MAX_DENSITY = 0.01
# Labels that list words must have one that recurs in this share of the concept's passages.
MIN_LIST_GROUNDING = 0.3
EMPTY_LABELS = {"empty", "none", "unknown", "n/a"}
REGION_RADIUS = 0.42
SEED = 7


def read_rows(folder: Path):
    for path in sorted(folder.glob("*.jsonl.gz")):
        with gzip.open(path, "rt", encoding="utf-8") as lines:
            yield from map(json.loads, lines)


def is_informative(label: str, grounding: float) -> bool:
    if len(label) < 3 or label.lower() in EMPTY_LABELS:
        return False
    is_word_list = label.count(",") >= 2
    return not is_word_list or grounding >= MIN_LIST_GROUNDING


def read_layer(studied: StudiedModel, layer: int) -> tuple[list[dict], np.ndarray]:
    stats = {
        int(row["index"]): (row["frac_nonzero"], row["maxActApprox"])
        for row in read_rows(studied.neuronpedia_dir("stats", layer))
    }
    noise = {i for la, i in json.loads(studied.chat_noise_path.read_text("utf-8")) if la == layer}
    with sqlite3.connect(EXAMPLES_PATH) as database:
        grounding = dict(
            database.execute("SELECT idx, grounding FROM examples WHERE layer = ?", (layer,))
        )
    concepts, embeddings, seen = [], [], set()
    for row in read_rows(studied.neuronpedia_dir("labels", layer)):
        index = int(row["index"])
        density, max_activation = stats[index]
        label = (row["description"] or "").strip()
        usable = (
            row["embedding"]
            and max_activation > 0
            and density <= MAX_DENSITY
            and index in grounding
            and index not in noise
            and is_informative(label, grounding[index])
        )
        if not usable or index in seen:
            continue
        seen.add(index)
        concepts.append(
            {
                "layer": layer,
                "index": index,
                "label": label,
                "max": round(max_activation, 2),
            }
        )
        embeddings.append(row["embedding"])
    return concepts, np.asarray(embeddings, dtype=np.float32)


def cluster(vectors: np.ndarray, count: int, rounds: int = 25) -> tuple[np.ndarray, np.ndarray]:
    """Spherical k-means with k-means++ seeding. Expects unit-length vectors."""
    rng = np.random.default_rng(SEED)
    centres = vectors[rng.integers(len(vectors))][None]
    while len(centres) < count:
        distance = np.clip(1 - (vectors @ centres.T).max(axis=1), 0, None) ** 2
        chosen = rng.choice(len(vectors), p=distance / distance.sum())
        centres = np.vstack([centres, vectors[chosen]])
    for _ in range(rounds):
        region = (vectors @ centres.T).argmax(axis=1)
        for number in range(count):
            members = vectors[region == number]
            if len(members):
                mean = members.mean(axis=0)
                centres[number] = mean / np.linalg.norm(mean)
    return (vectors @ centres.T).argmax(axis=1), centres


def principal_axes(vectors: np.ndarray, count: int) -> np.ndarray:
    centred = vectors - vectors.mean(axis=0)
    _, axes = np.linalg.eigh(centred.T @ centred)
    return centred @ axes[:, ::-1][:, :count]


def spread_apart(centres: np.ndarray, gap: float, rounds: int = 300) -> np.ndarray:
    """Push region centres apart until none overlap, keeping related regions adjacent."""
    points = centres.copy()
    for _ in range(rounds):
        offset = points[:, None] - points[None]
        distance = np.linalg.norm(offset, axis=-1) + np.eye(len(points)) * 1e9
        push = np.clip(gap - distance, 0, None)[..., None] * offset / distance[..., None]
        points += 0.25 * push.sum(axis=1)
        points *= 0.995
    return points - points.mean(axis=0)


def place(vectors: np.ndarray, region: np.ndarray, centres: np.ndarray) -> np.ndarray:
    layout = principal_axes(centres, 3)
    layout = spread_apart(layout / np.abs(layout).max(), gap=REGION_RADIUS * 2.6)
    positions = np.empty((len(vectors), 3), dtype=np.float32)
    for number in range(len(centres)):
        member = region == number
        local = principal_axes(vectors[member], 3)
        # Rank-based radius fills the ball evenly; raw distances pile up in the middle.
        length = np.linalg.norm(local, axis=1, keepdims=True) + 1e-9
        rank = length.argsort(axis=0).argsort(axis=0) / len(local)
        positions[member] = layout[number] + REGION_RADIUS * np.cbrt(rank) * local / length
    return positions


def main(model_name: str = "270m") -> None:
    studied = MODELS[model_name]
    region_names = REGION_NAMES[studied.name]
    with ProcessPoolExecutor(max_workers=len(studied.layers)) as pool:
        layers = list(pool.map(read_layer, repeat(studied), studied.layers))
    concepts = [concept for layer_concepts, _ in layers for concept in layer_concepts]
    vectors = np.vstack([embeddings for _, embeddings in layers])
    vectors /= np.linalg.norm(vectors, axis=1, keepdims=True)

    region, centres = cluster(vectors, len(region_names))
    positions = place(vectors, region, centres)
    closeness = (vectors * centres[region]).sum(axis=1)
    for number, name in enumerate(region_names):
        members = np.flatnonzero(region == number)
        typical = members[closeness[members].argsort()[::-1][:400:45]]
        print(f"\n[{number}] {name} ({len(members)})")
        print("   " + " | ".join(concepts[i]["label"][:45] for i in typical))

    for concept, number, position in zip(concepts, region, positions):
        concept["region"] = int(number)
        concept["at"] = [round(float(value), 3) for value in position]
    studied.catalogue_path.parent.mkdir(parents=True, exist_ok=True)
    studied.catalogue_path.write_text(
        json.dumps({"regions": region_names, "concepts": concepts}, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"\nWrote {len(concepts)} concepts to {studied.catalogue_path}")


if __name__ == "__main__":
    main(*sys.argv[1:])
