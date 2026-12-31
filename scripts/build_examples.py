"""Builds data/examples.sqlite: for each concept, the text that wakes it and the words it promotes.

Replaces one model's concepts and leaves the other's.
Run: python -m scripts.build_examples [270m | 1b]
"""

import gzip
import json
import re
import sqlite3
import sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from functools import cache
from itertools import repeat
from pathlib import Path

from inkling.assets import EXAMPLES_PATH, MODELS, StudiedModel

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
def read_labels(studied: StudiedModel, layer: int) -> dict[int, str]:
    labels = {}
    for path in studied.neuronpedia_dir("labels", layer).glob("*.jsonl.gz"):
        with gzip.open(path, "rt", encoding="utf-8") as lines:
            for row in map(json.loads, lines):
                labels.setdefault(int(row["index"]), row["description"] or "")
    return labels


def read_promoted_words(studied: StudiedModel, layer: int) -> dict[int, list[str]]:
    promoted = {}
    for path in studied.neuronpedia_dir("stats", layer).glob("*.jsonl.gz"):
        with gzip.open(path, "rt", encoding="utf-8") as lines:
            for row in map(json.loads, lines):
                promoted[int(row["index"])] = row["pos_str"]
    return promoted


def summarise(studied: StudiedModel, layer: int, path: Path) -> list[tuple[int, int, str, float]]:
    passages = defaultdict(list)
    with gzip.open(path, "rt", encoding="utf-8") as lines:
        for row in map(json.loads, lines):
            passages[int(row["index"])].append((row["maxValue"], snippet(row)))
    labels = read_labels(studied, layer)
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


def main(model_name: str = "270m") -> None:
    studied = MODELS[model_name]
    jobs = [
        (studied, layer, path)
        for layer in studied.layers
        for path in sorted(studied.neuronpedia_dir("examples", layer).glob("*.gz"))
    ]
    EXAMPLES_PATH.parent.mkdir(exist_ok=True)
    with sqlite3.connect(EXAMPLES_PATH) as database, ProcessPoolExecutor(max_workers=5) as pool:
        database.execute(
            "CREATE TABLE IF NOT EXISTS examples"
            " (layer INT, idx INT, snippets TEXT, grounding REAL, promotes TEXT,"
            " PRIMARY KEY (layer, idx)) WITHOUT ROWID"
        )
        database.executemany("DELETE FROM examples WHERE layer = ?", [(layer,) for layer in studied.layers])
        for summaries in pool.map(summarise, *zip(*jobs, strict=True)):
            database.executemany(
                "INSERT INTO examples (layer, idx, snippets, grounding) VALUES (?, ?, ?, ?)", summaries
            )
        for layer, promoted in zip(
            studied.layers, pool.map(read_promoted_words, repeat(studied), studied.layers), strict=True
        ):
            database.executemany(
                "UPDATE examples SET promotes = ? WHERE layer = ? AND idx = ?",
                [(json.dumps(words, ensure_ascii=False), layer, i) for i, words in promoted.items()],
            )
        count = database.execute("SELECT count(*), count(promotes) FROM examples").fetchone()
    print(f"{EXAMPLES_PATH} now holds {count[0]} concepts ({count[1]} with promoted words)")


if __name__ == "__main__":
    main(*sys.argv[1:])
