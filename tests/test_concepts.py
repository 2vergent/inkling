import torch

from inkling.concepts import (
    ActiveConcept,
    ConceptDictionary,
    ConceptInfo,
    active_concepts,
    coverage,
    distinct_labels,
    steering_nudge,
)


def two_concept_dictionary() -> ConceptDictionary:
    return ConceptDictionary(
        layer=5,
        w_enc=torch.eye(2),
        b_enc=torch.zeros(2),
        threshold=torch.tensor([1.0, 1.0]),
        w_dec=torch.eye(2),
        b_dec=torch.zeros(2),
    )


def test_encode_silences_concepts_at_or_below_their_threshold():
    activations = two_concept_dictionary().encode(torch.tensor([3.0, 1.0]))
    assert activations.tolist() == [3.0, 0.0]


def test_active_concepts_ranks_by_relative_strength_and_skips_uncatalogued_ones():
    catalogue = {
        0: ConceptInfo("weak for it", max_activation=100),
        1: ConceptInfo("strong for it", max_activation=10),
        2: ConceptInfo("silent", max_activation=10),
    }
    found = active_concepts(5, torch.tensor([20.0, 9.0, 0.0, 7.0]), catalogue)
    assert [(c.label, c.intensity) for c in found] == [("strong for it", 0.9), ("weak for it", 0.2)]


def test_distinct_labels_keeps_the_strongest_of_each():
    strong, weak = (ActiveConcept(5, i, label, 1.0, 0.5) for i, label in ((1, "who"), (2, "Who")))
    assert distinct_labels([strong, weak]) == [strong]


def test_coverage_separates_what_we_show_from_what_was_extracted():
    dictionary = two_concept_dictionary()
    hidden = torch.tensor([3.0, 4.0])  # Squared length 25, of which the first concept holds 9.
    first = ActiveConcept(5, 0, "first", 3.0, 0.5)
    found = coverage(dictionary, hidden, [first])
    assert (round(found.shown, 5), found.extracted) == (0.36, 1.0)
    silenced = coverage(dictionary, torch.tensor([3.0, 1.0]), [])
    assert (silenced.shown, round(silenced.extracted, 5)) == (0.0, 0.9)


def test_steering_moves_only_the_chosen_concept_to_its_target():
    dictionary = two_concept_dictionary()
    hidden = torch.tensor([[3.0, 2.0], [0.0, 2.0]])
    nudged = hidden + steering_nudge(dictionary, hidden, index=0, target=5.0)
    assert dictionary.encode(nudged).tolist() == [[5.0, 2.0], [5.0, 2.0]]


def test_switching_off_leaves_tokens_without_the_concept_untouched():
    hidden = torch.tensor([[3.0, 2.0], [0.5, 2.0]])
    nudge = steering_nudge(two_concept_dictionary(), hidden, index=0, target=0.0)
    assert nudge.tolist() == [[-3.0, 0.0], [0.0, 0.0]]
