import torch

from inkling.concepts import ActiveConcept
from inkling.links import (
    Effects,
    choose_story,
    links_between,
    relative_loss,
    remaining_links,
    strongest_links,
)


def concept(layer: int, index: int, intensity: float = 0.5) -> ActiveConcept:
    return ActiveConcept(layer, index, f"concept {layer}:{index}", activation=10.0, intensity=intensity)


def test_relative_loss_is_one_when_the_target_disappears_and_negative_when_it_grows():
    loss = relative_loss(torch.tensor([10.0, 10.0, 10.0]), torch.tensor([0.0, 10.0, 15.0]))
    assert loss.tolist() == [1.0, 0.0, -0.5]


def test_story_prefers_influence_over_strength_and_traces_back_from_the_word():
    candidates = [concept(5, 1, 0.9), concept(5, 2, 0.4), concept(9, 3, 0.9), concept(9, 4, 0.4)]
    on_concepts = torch.zeros(4, 4)
    on_concepts[0, 2] = 1.0  # A big effect, but on a concept that did not matter to the word.
    on_concepts[1, 3] = 0.8
    effects = Effects(on_concepts, on_word=torch.tensor([0.0, 0.0, 0.0, 0.6]))
    assert choose_story(candidates, effects, per_layer=1, eligible=[0, 1, 2, 3]) == [1, 3]
    assert choose_story(candidates, effects, per_layer=1, eligible=[0, 2, 3]) == [0, 3]


def test_links_keep_measurable_effects_between_shown_concepts_only():
    candidates = [concept(5, 1), concept(9, 2), concept(9, 3)]
    on_concepts = torch.tensor([[0.0, 0.4, 0.9], [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]])
    effects = Effects(on_concepts, on_word=torch.tensor([0.01, -0.3, 0.9]))
    found = [(link.source, link.target, link.effect) for link in links_between(candidates, effects, [0, 1])]
    assert found == [((5, 1), (9, 2), 0.4), ((9, 2), None, -0.3)]


def test_each_minor_concept_gets_only_its_strongest_link_in_or_out():
    candidates = [concept(5, 1), concept(5, 2), concept(9, 3), concept(9, 4)]
    on_concepts = torch.zeros(4, 4)
    on_concepts[0] = torch.tensor([0.0, 0.0, 0.2, 0.6])
    on_concepts[1] = torch.tensor([0.0, 0.0, -0.5, 0.0])
    effects = Effects(on_concepts, on_word=torch.tensor([0.1, 0.01, 0.3, 0.0]))
    found = [
        (link.source, link.target, link.effect) for link in strongest_links(candidates, effects, [0, 2, 3])
    ]
    assert found == [((5, 1), (9, 4), 0.6), ((5, 2), (9, 3), -0.5)]


def test_the_remaining_links_are_every_measurable_one_not_drawn_already():
    candidates = [concept(5, 1), concept(9, 2), concept(9, 3)]
    on_concepts = torch.tensor([[0.0, 0.4, -0.9], [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]])
    effects = Effects(on_concepts, on_word=torch.tensor([0.01, 0.3, 0.2]))
    drawn = links_between(candidates, effects, [0, 1])
    # Places follow the given order, so candidate 2 is at place 0.
    assert remaining_links(candidates, effects, [2, 0, 1], drawn) == [(0, None, 0.2), (1, 0, -0.9)]


def test_a_concept_without_a_measurable_effect_gets_no_line():
    effects = Effects(torch.full((2, 2), 0.04), on_word=None)
    assert strongest_links([concept(5, 1), concept(9, 2)], effects, [0, 1]) == []
