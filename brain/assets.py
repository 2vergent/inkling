"""Loads the model, concept dictionaries and concept catalogue from disk."""

import json
import os
from pathlib import Path

import torch
from safetensors.torch import load_file
from transformers import AutoModelForCausalLM, AutoTokenizer

from brain.concepts import ConceptDictionary, ConceptInfo

# The only layers of Gemma 3 270M whose concepts Neuronpedia has labelled.
LAYERS = (5, 9, 12, 15)

REPO_ROOT = Path(__file__).resolve().parent.parent
CATALOGUE_PATH = REPO_ROOT / "web" / "public" / "catalogue.json"
EXAMPLES_PATH = REPO_ROOT / "data" / "examples.sqlite"
CHAT_NOISE_PATH = REPO_ROOT / "data" / "chat_noise.json"


def models_dir() -> Path:
    path = Path(os.environ.get("BRAIN_MODELS_DIR", r"D:\Installed Apps\llm-brain\models"))
    if not path.is_dir():
        raise FileNotFoundError(f"BRAIN_MODELS_DIR: expected a folder of model files at {path}")
    return path


def load_language_model():
    path = models_dir() / "gemma-3-270m-it"
    tokenizer = AutoTokenizer.from_pretrained(path)
    model = AutoModelForCausalLM.from_pretrained(path, dtype=torch.float32)
    return tokenizer, model.eval()


def load_dictionaries() -> dict[int, ConceptDictionary]:
    folder = models_dir() / "gemma-scope-2-270m-it"
    return {
        layer: ConceptDictionary(layer=layer, **load_file(folder / f"layer_{layer}.safetensors"))
        for layer in LAYERS
    }


def load_catalogue() -> dict[int, dict[int, ConceptInfo]]:
    if not CATALOGUE_PATH.is_file():
        raise FileNotFoundError(
            f"No concept catalogue at {CATALOGUE_PATH}; run `python -m scripts.build_catalogue`"
        )
    catalogue: dict[int, dict[int, ConceptInfo]] = {layer: {} for layer in LAYERS}
    for concept in json.loads(CATALOGUE_PATH.read_text(encoding="utf-8"))["concepts"]:
        catalogue[concept["layer"]][concept["index"]] = ConceptInfo(
            label=concept["label"],
            max_activation=concept["max"],
        )
    return catalogue
