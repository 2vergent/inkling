"""Turns a layer's hidden state into named concepts, and concepts back into nudges.

Pure tensor maths only: no model, files or network, so it can be tested directly.
"""

from dataclasses import dataclass

import torch


@dataclass(frozen=True)
class ConceptDictionary:
    """One layer's sparse autoencoder: 16k directions that the hidden state decomposes into."""

    layer: int
    w_enc: torch.Tensor
    b_enc: torch.Tensor
    threshold: torch.Tensor
    w_dec: torch.Tensor
    b_dec: torch.Tensor

    def encode(self, hidden: torch.Tensor) -> torch.Tensor:
        strength = hidden @ self.w_enc + self.b_enc
        return strength * (strength > self.threshold)

    def encode_one(self, hidden: torch.Tensor, index: int) -> torch.Tensor:
        strength = hidden @ self.w_enc[:, index] + self.b_enc[index]
        return strength * (strength > self.threshold[index])

    def decode(self, activations: torch.Tensor) -> torch.Tensor:
        return activations @ self.w_dec + self.b_dec


@dataclass(frozen=True)
class ConceptInfo:
    label: str
    max_activation: float


@dataclass(frozen=True)
class ActiveConcept:
    layer: int
    index: int
    label: str
    activation: float
    # Activation relative to the strongest this concept is known to reach, so layers are comparable.
    intensity: float

    @property
    def key(self) -> tuple[int, int]:
        return self.layer, self.index


def active_concepts(
    layer: int, activations: torch.Tensor, catalogue: dict[int, ConceptInfo]
) -> list[ActiveConcept]:
    """The catalogued concepts active on one token, strongest first."""
    active = [
        ActiveConcept(
            layer=layer,
            index=index,
            label=info.label,
            activation=activation,
            intensity=round(min(1.0, activation / info.max_activation), 3),
        )
        for index in activations.nonzero().flatten().tolist()
        if (info := catalogue.get(index)) and (activation := activations[index].item())
    ]
    return sorted(active, key=lambda concept: concept.intensity, reverse=True)


@dataclass(frozen=True)
class Coverage:
    """Shares of the model's activity that concepts account for; 1 is all of it."""

    # By the concepts we show.
    shown: float
    # By every concept researchers extracted, including those we leave out.
    extracted: float


def coverage(dictionary: ConceptDictionary, hidden: torch.Tensor, shown: list[ActiveConcept]) -> Coverage:
    """Rebuilds one token's hidden state from its concepts and compares it with the real one."""
    activations = dictionary.encode(hidden)
    only_shown = torch.zeros_like(activations)
    indices = [concept.index for concept in shown]
    only_shown[indices] = activations[indices]
    # Distance from the dictionary's own starting point, which no concept accounts for.
    total = (hidden - dictionary.b_dec).square().sum()

    def share(kept: torch.Tensor) -> float:
        missed = (hidden - dictionary.decode(kept)).square().sum()
        # A few concepts alone can overshoot, which explains nothing rather than less than nothing.
        return max(0.0, 1 - (missed / total).item())

    return Coverage(shown=share(only_shown), extracted=share(activations))


def distinct_labels(concepts: list[ActiveConcept]) -> list[ActiveConcept]:
    """Drops weaker concepts that share a label; two dots both called "who" explain nothing extra."""
    first_by_label: dict[str, ActiveConcept] = {}
    for concept in concepts:
        first_by_label.setdefault(concept.label.lower(), concept)
    return list(first_by_label.values())


def steering_nudge(
    dictionary: ConceptDictionary, hidden: torch.Tensor, index: int, target: float
) -> torch.Tensor:
    """Change needed so concept `index` sits at `target` on every token in `hidden`."""
    # Not `encode`: look-back steers whole questions times their word count, 16k concepts each.
    current = dictionary.encode_one(hidden, index)
    return (target - current).unsqueeze(-1) * dictionary.w_dec[index]
