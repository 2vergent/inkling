"""Reads and alters the model's hidden state at the layers whose concepts we know."""

from dataclasses import dataclass

import torch

from inkling.concepts import ActiveConcept, ConceptDictionary, steering_nudge


@dataclass(frozen=True)
class Nudge:
    layer: int
    index: int
    target: float


class LayerTaps:
    """While open, records each tapped layer's output for the last token of every batch row.

    `switched_off` removes one concept per batch row, so a single pass runs many experiments.
    """

    def __init__(self, model, dictionaries: dict[int, ConceptDictionary], nudge: Nudge | None):
        self.recorded: dict[int, torch.Tensor] = {}
        self.switched_off: list[ActiveConcept] = []
        self._dictionaries = dictionaries
        self._nudge = nudge
        self._hooks = [
            model.model.layers[layer].register_forward_hook(self._make_hook(layer))
            for layer in dictionaries
        ]

    def __enter__(self) -> "LayerTaps":
        return self

    def __exit__(self, *_exception) -> None:
        for hook in self._hooks:
            hook.remove()

    def _make_hook(self, layer: int):
        dictionary = self._dictionaries[layer]

        def hook(_module, _inputs, output):
            hidden = output[0] if isinstance(output, tuple) else output
            # In-place edits, so the rest of the network sees the altered state.
            if self._nudge and self._nudge.layer == layer:
                hidden += steering_nudge(dictionary, hidden, self._nudge.index, self._nudge.target)
            for row, concept in enumerate(self.switched_off):
                if concept.layer == layer:
                    hidden[row, -1] -= concept.activation * dictionary.w_dec[concept.index]
            self.recorded[layer] = hidden[:, -1].clone()

        return hook
