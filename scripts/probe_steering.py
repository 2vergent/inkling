"""Tries turning concepts up and down, to find strengths that change answers without breaking them.

Run: python -m scripts.probe_steering [first] [last]   (slice of EXPERIMENTS)
"""

import sys

import torch

from inkling.assets import load_catalogue, load_dictionaries, load_language_model
from inkling.generate import Brain, Steering

# (prompt, layer, words the concept's label must contain)
EXPERIMENTS = [
    ("Tell me a very short story.", 9, "cat and its actions"),
    ("Tell me a very short story.", 12, "food items and recipes"),
    ("Tell me a very short story.", 12, "Shakespearean plays"),
    ("Tell me a very short story.", 12, "Spain and Spanish"),
    ("What should I do this weekend?", 9, "France and Paris"),
    ("What should I do this weekend?", 12, "food items and recipes"),
    ("What should I do this weekend?", 15, "python code"),
    ("What should I do this weekend?", 5, "expressing sympathy"),
]
LEVELS = (1.0, 2.0, 3.0, 5.0)
TOKENS = 20


def main() -> None:
    torch.set_num_threads(2)
    catalogue = load_catalogue()
    brain = Brain(*load_language_model(), load_dictionaries(), catalogue)
    first, last = map(int, sys.argv[1:3] or (0, len(EXPERIMENTS)))
    for prompt, layer, words in EXPERIMENTS[first:last]:
        index, info = next(
            (index, info) for index, info in catalogue[layer].items() if words in info.label
        )
        print(f"\n### {prompt}  ~  L{layer} #{index} {info.label!r}")
        print(f"  normal: {''.join(s.text for s in brain.think(prompt, TOKENS))!r}")
        for level in LEVELS:
            steps = brain.think(prompt, TOKENS, Steering(layer, index, level))
            print(f"  x{level:<4}: {''.join(s.text for s in steps)!r}")


if __name__ == "__main__":
    main()
