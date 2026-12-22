"""Builds data/examples.sqlite: for each concept, the text that wakes it and the words it promotes.

Run: python -m scripts.build_examples
"""

import gzip
import json
import re
import sqlite3
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from functools import cache
from pathlib import Path

from brain.assets import EXAMPLES_PATH, LAYERS, models_dir

SNIPPETS_KEPT = 4
WORDS_BEFORE, WORDS_AFTER = 14, 8
LETTERS = re.compile(r"[^\W\d_]{3,}")
FILLER = {"and", "the", "for", "with", "that", "from", "specific", "words", "names", "followed", "related"}


def snippet(row: dict) -> dict[str, str]:
    peak = row["maxValueTokenIndex"]
    tokens = [token.replace("▁", " ") for token in row["tokens"]]
    return {
        "before": "".join(tokens[max(0, peak - WORDS_BEFORE) : peak]),
        "peak": tokens[peak],
        "after": "".join(tokens[peak + 1 : peak + 1 + WORDS_AFTER]),
    }


def grounding(label: str, snippets: list[dict[str, str]]) -> float:
    """Share of passages containing the label's best-represented word.

    A label like "Vicuna, Stranger Things, Baywatch" lists one-off words from single passages, so
    none recurs; "Paris, France, French" recurs in most of them.
    """
    texts = ["".join(part.values()).lower() for part in snippets]
    words = set(LETTERS.findall(label.lower())) - FILLER
    return max((sum(word in text for text in texts) / len(texts) for word in words), default=0.0)


# Each worker handles many files from the same layer.
@cache
def read_labels(layer: int) -> dict[int, str]:
    labels = {}
    for path in (models_dir() / "neuronpedia-labels" / str(layer)).glob("*.jsonl.gz"):
        with gzip.open(path, "rt", encoding="utf-8") as lines:
            for row in map(json.loads, lines):
                labels.setdefault(int(row["index"]), row["description"] or "")
    return labels


def read_promoted_words(layer: int) -> dict[int, list[str]]:
    promoted = {}
    for path in (models_dir() / "neuronpedia-stats" / str(layer)).glob("*.jsonl.gz"):
        with gzip.open(path, "rt", encoding="utf-8") as lines:
            for row in map(json.loads, lines):
                promoted[int(row["index"])] = row["pos_str"]
    return promoted


def summarise(job: tuple[int, Path]) -> list[tuple[int, int, str, float]]:
    layer, path = job
    passages = defaultdict(list)
    with gzip.open(path, "rt", encoding="utf-8") as lines:
        for row in map(json.loads, lines):
            passages[int(row["index"])].append((row["maxValue"], snippet(row)))
    labels = read_labels(layer)
    summaries = []
    for index, found in passages.items():
        found.sort(key=lambda pair: pair[0], reverse=True)
        snippets = [passage for _, passage in found]
        # Many passages are near-copies; one per distinct run-up to the peak is enough.
        distinct = list({s["before"][-20:] + s["peak"]: s for s in reversed(snippets)}.values())[::-1]
        summaries.append(
            (
                layer,
                index,
                json.dumps(distinct[:SNIPPETS_KEPT], ensure_ascii=False),
                grounding(labels.get(index, ""), snippets),
            )
        )
    return summaries


def main() -> None:
    folder = models_dir() / "neuronpedia-examples"
    jobs = [(layer, path) for layer in LAYERS for path in sorted((folder / str(layer)).glob("*.gz"))]
    EXAMPLES_PATH.parent.mkdir(exist_ok=True)
    EXAMPLES_PATH.unlink(missing_ok=True)
    with sqlite3.connect(EXAMPLES_PATH) as database, ProcessPoolExecutor(max_workers=5) as pool:
        database.execute(
            "CREATE TABLE examples (layer INT, idx INT, snippets TEXT, grounding REAL, promotes TEXT,"
            " PRIMARY KEY (layer, idx)) WITHOUT ROWID"
        )
        for summaries in pool.map(summarise, jobs):
            database.executemany(
                "INSERT INTO examples (layer, idx, snippets, grounding) VALUES (?, ?, ?, ?)", summaries
            )
        for layer, promoted in zip(LAYERS, pool.map(read_promoted_words, LAYERS)):
            database.executemany(
                "UPDATE examples SET promotes = ? WHERE layer = ? AND idx = ?",
                [(json.dumps(words, ensure_ascii=False), layer, i) for i, words in promoted.items()],
            )
        count = database.execute("SELECT count(*), count(promotes) FROM examples").fetchone()
    print(f"Wrote {count[0]} concepts ({count[1]} with promoted words) to {EXAMPLES_PATH}")


if __name__ == "__main__":
    main()
