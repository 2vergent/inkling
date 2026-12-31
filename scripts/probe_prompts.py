"""Prints what the model reads, thinks and says, to judge if concepts and links make sense.

Run: python -m scripts.probe_prompts "Your question" ["Another question" ...]
"""

import sys
import time

import torch

from inkling.assets import load_catalogue, load_dictionaries, load_language_model
from inkling.generate import Brain

ANSWER_TOKENS = 12


def main() -> None:
    # Two threads mimics the two-core VM this may later run on.
    torch.set_num_threads(2)
    brain = Brain(*load_language_model(), load_dictionaries(), load_catalogue())
    for prompt in sys.argv[1:]:
        started = time.perf_counter()
        frames = list(brain.think(prompt, ANSWER_TOKENS))
        each = (time.perf_counter() - started) / len(frames)
        print(f"\n### {prompt}  [{each:.2f}s per word piece]")
        for frame in frames:
            label = {concept.key: concept.label[:34] for concept in frame.concepts}
            print(f"  {frame.phase[:4]} {frame.text!r}: " + " | ".join(label.values()))
            for link in sorted(frame.links, key=lambda link: -abs(link.effect))[:4]:
                target = "THE WORD" if link.target is None else label[link.target]
                print(f"        {link.effect:+.0%} {label[link.source]} -> {target}")


if __name__ == "__main__":
    main()
