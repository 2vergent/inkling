"""Names the models we study, and loads their weights, concept dictionaries and catalogues from disk."""

import json
import os
from dataclasses import dataclass
from pathlib import Path

import torch
from safetensors.torch import load_file
from transformers import AutoModelForCausalLM, AutoTokenizer

from inkling.concepts import ConceptDictionary, ConceptInfo

REPO_ROOT = Path(__file__).resolve().parent.parent
PAGE_FILES = REPO_ROOT / "web" / "public"
# Holds every model's concepts: no layer number is studied in two models, so layer and index are enough.
EXAMPLES_PATH = REPO_ROOT / "data" / "examples.sqlite"


@dataclass(frozen=True)
class StudiedModel:
    name: str
    # The only layers whose concepts Neuronpedia has labelled.
    layers: tuple[int, ...]
    # Start of the names of the folders holding Neuronpedia's files.
    neuronpedia: str

    @property
    def catalogue_path(self) -> Path:
        return PAGE_FILES / f"catalogue-{self.name}.json"

    @property
    def chat_noise_path(self) -> Path:
        return REPO_ROOT / "data" / f"chat_noise-{self.name}.json"

    def neuronpedia_dir(self, kind: str, layer: int) -> Path:
        return models_dir() / f"{self.neuronpedia}-{kind}" / str(layer)


# Answers visitors' own questions live.
SMALL = StudiedModel("270m", (5, 9, 12, 15), "neuronpedia")
# Too slow and large to run live, so its answers are recorded.
BIGGER = StudiedModel("1b", (7, 13, 17, 22), "neuronpedia-1b")
MODELS = {model.name: model for model in (SMALL, BIGGER)}


def models_dir() -> Path:
    path = Path(os.environ.get("INKLING_MODELS_DIR", REPO_ROOT / "models"))
    if not path.is_dir():
        raise FileNotFoundError(
            f"Expected a folder of model files at {path}: set INKLING_MODELS_DIR or see docs/data-pipeline.md"
        )
    return path


def load_language_model(studied: StudiedModel = SMALL):
    path = models_dir() / f"gemma-3-{studied.name}-it"
    tokenizer = AutoTokenizer.from_pretrained(path)
    model = AutoModelForCausalLM.from_pretrained(path, dtype=torch.float32)
    return tokenizer, model.eval()


def load_dictionaries(studied: StudiedModel = SMALL) -> dict[int, ConceptDictionary]:
    folder = models_dir() / f"gemma-scope-2-{studied.name}-it"
    return {
        layer: ConceptDictionary(layer=layer, **load_file(folder / f"layer_{layer}.safetensors"))
        for layer in studied.layers
    }


def load_catalogue(studied: StudiedModel = SMALL) -> dict[int, dict[int, ConceptInfo]]:
    path = studied.catalogue_path
    if not path.is_file():
        raise FileNotFoundError(
            f"No concept catalogue at {path}; run `python -m scripts.build_catalogue {studied.name}`"
        )
    catalogue: dict[int, dict[int, ConceptInfo]] = {layer: {} for layer in studied.layers}
    for concept in json.loads(path.read_text(encoding="utf-8"))["concepts"]:
        catalogue[concept["layer"]][concept["index"]] = ConceptInfo(
            label=concept["label"],
            max_activation=concept["max"],
        )
    return catalogue
