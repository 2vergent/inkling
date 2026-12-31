"""Confirms our concept readings match Neuronpedia's published ones, so its labels apply to us.

Run: python -m scripts.check_against_neuronpedia [270m | 1b]
"""

import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from itertools import repeat

import torch

from inkling.assets import MODELS, StudiedModel, load_dictionaries, load_language_model

INDICES = (250, 900, 4000, 12000)
URL = "https://www.neuronpedia.org/api/feature/gemma-3-{model}-it/{layer}-gemmascope-2-res-16k/{index}"


def fetch_example(
    studied: StudiedModel, key: tuple[int, int]
) -> tuple[int, int, list[str], list[float]] | None:
    layer, index = key
    with urllib.request.urlopen(
        URL.format(model=studied.name, layer=layer, index=index), timeout=40
    ) as response:
        examples = json.load(response)["activations"]
    if not examples:
        return None
    return layer, index, examples[0]["tokens"], examples[0]["values"]


@torch.inference_mode()
def main(model_name: str = "270m") -> None:
    studied = MODELS[model_name]
    tokenizer, model = load_language_model(studied)
    dictionaries = load_dictionaries(studied)
    with ThreadPoolExecutor(max_workers=8) as pool:
        examples = pool.map(
            fetch_example, repeat(studied), [(la, i) for la in studied.layers for i in INDICES]
        )
    for layer, index, tokens, published in filter(None, examples):
        ids = torch.tensor([tokenizer.convert_tokens_to_ids([t.replace(" ", "▁") for t in tokens])])
        # hidden_states[0] is the embedding, so layer N's output is at N + 1.
        hidden = model(ids, output_hidden_states=True).hidden_states[layer + 1][0]
        ours = dictionaries[layer].encode(hidden)[:, index]
        peak = int(torch.tensor(published).argmax())
        rebuilt = dictionaries[layer].decode(dictionaries[layer].encode(hidden[1:]))
        error = (hidden[1:] - rebuilt).pow(2).sum() / (hidden[1:] - hidden[1:].mean(0)).pow(2).sum()
        print(
            f"L{layer:<2} #{index:<5} published={published[peak]:8.1f} ours={ours[peak]:8.1f} "
            f"unknown_tokens={(ids == tokenizer.unk_token_id).sum().item()} explained={1 - error:.2f}"
        )


if __name__ == "__main__":
    main(*sys.argv[1:])
