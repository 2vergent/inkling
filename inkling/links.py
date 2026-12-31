"""Decides which concepts tell the story of one word, and which links between them to show.

Pure logic over measured effects. An effect is how much of the target disappears when the source
is switched off: 1 means all of it, 0 none, and below 0 that the source was holding it back.
"""

from dataclasses import dataclass

import torch

from inkling.concepts import ActiveConcept, distinct_labels

# Weaker effects are too small to be worth a line on screen.
MIN_EFFECT = 0.05
# Lets a strong concept with few measurable effects still beat a faint one with none.
INTENSITY_WEIGHT = 0.3
# Only strong concepts can be main ones, however large a faint one's effect.
CONTENDERS_PER_LAYER = 6
SHOWN_PER_LAYER = 2


@dataclass(frozen=True)
class Link:
    source: tuple[int, int]
    # None means the word itself.
    target: tuple[int, int] | None
    effect: float


@dataclass(frozen=True)
class Effects:
    """Row = concept switched off, column = concept affected, in candidate order."""

    on_concepts: torch.Tensor
    # None while reading, when no word is being chosen.
    on_word: torch.Tensor | None


def relative_loss(before: torch.Tensor, after: torch.Tensor) -> torch.Tensor:
    return ((before - after) / before).clamp(-1, 1)


def choose_story(
    candidates: list[ActiveConcept], effects: Effects, per_layer: int, eligible: list[int]
) -> list[int]:
    """Work backwards from the word, keeping in each layer what most affected what came after."""
    chosen: list[int] = []
    for layer in sorted({c.layer for c in candidates}, reverse=True):

        def importance(position: int) -> float:
            # Reads the layers chosen so far: sorted() calls this before `chosen` is rebound below.
            influence = effects.on_concepts[position, chosen].abs().sum().item()  # noqa: B023
            if effects.on_word is not None:
                influence += abs(effects.on_word[position].item())
            return influence + INTENSITY_WEIGHT * candidates[position].intensity

        in_layer = [i for i in eligible if candidates[i].layer == layer]
        chosen = sorted(in_layer, key=importance, reverse=True)[:per_layer] + chosen
    return chosen


def links_between(candidates: list[ActiveConcept], effects: Effects, chosen: list[int]) -> list[Link]:
    links = []
    for source in chosen:
        reached = [(target, effects.on_concepts[source, target].item()) for target in chosen]
        if effects.on_word is not None:
            reached.append((None, effects.on_word[source].item()))
        links += [
            _link(candidates, source, target, effect)
            for target, effect in reached
            if abs(effect) >= MIN_EFFECT
        ]
    return links


def strongest_links(candidates: list[ActiveConcept], effects: Effects, positions: list[int]) -> list[Link]:
    """The single strongest link, in or out, of each concept in `positions`.

    All of their links would be hundreds of lines; one each shows where every concept fits in.
    """
    links = {}
    for position in positions:
        ends = [
            (position, target, effect) for target, effect in enumerate(effects.on_concepts[position].tolist())
        ]
        ends += [
            (source, position, effect)
            for source, effect in enumerate(effects.on_concepts[:, position].tolist())
        ]
        if effects.on_word is not None:
            ends.append((position, None, effects.on_word[position].item()))
        source, target, effect = max(ends, key=lambda end: abs(end[2]))
        if abs(effect) >= MIN_EFFECT:
            # Two concepts can be each other's strongest, which is still one line.
            links[source, target] = _link(candidates, source, target, effect)
    return list(links.values())


@dataclass(frozen=True)
class Arrangement:
    """What one word shows: its main concepts and their links, then everything else that was active."""

    concepts: list[ActiveConcept]
    links: list[Link]
    also_active: list[ActiveConcept]
    side_links: list[Link]
    # Ends are places in `concepts` followed by `also_active`.
    other_links: list[tuple[int, int | None, float]]


def arrange(active: list[ActiveConcept], effects: Effects, layers: list[int]) -> Arrangement:
    """Picks the main concepts from the strongest of each layer, and sorts every link into its place."""
    contenders = {
        concept.key
        for layer in layers
        for concept in distinct_labels([c for c in active if c.layer == layer])[:CONTENDERS_PER_LAYER]
    }
    eligible = [i for i, concept in enumerate(active) if concept.key in contenders]
    story = choose_story(active, effects, SHOWN_PER_LAYER, eligible)
    others = [i for i in range(len(active)) if i not in story]
    links = links_between(active, effects, story)
    side_links = strongest_links(active, effects, others)
    return Arrangement(
        concepts=[active[i] for i in story],
        links=links,
        also_active=[active[i] for i in others],
        side_links=side_links,
        other_links=remaining_links(active, effects, story + others, links + side_links),
    )


def remaining_links(
    candidates: list[ActiveConcept], effects: Effects, order: list[int], drawn: list[Link]
) -> list[tuple[int, int | None, float]]:
    """Every other measurable link, as (source, target, effect), for when one concept is opened.

    There can be over a thousand per word, so ends are places in `order` rather than whole keys.
    """
    known = {(link.source, link.target) for link in drawn}
    links = []
    for place, source in enumerate(order):
        row = effects.on_concepts[source].tolist()
        reached = [
            (target_place, candidates[target].key, row[target]) for target_place, target in enumerate(order)
        ]
        if effects.on_word is not None:
            reached.append((None, None, effects.on_word[source].item()))
        links += [
            (place, target_place, round(effect, 3))
            for target_place, target, effect in reached
            if abs(effect) >= MIN_EFFECT and (candidates[source].key, target) not in known
        ]
    return links


def _link(candidates: list[ActiveConcept], source: int, target: int | None, effect: float) -> Link:
    return Link(
        source=candidates[source].key,
        target=None if target is None else candidates[target].key,
        effect=round(effect, 3),
    )
