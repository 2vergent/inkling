from inkling.promoted_words import related_words

PASSAGES = [{"before": "a guided", "peak": " tour", "after": " and the boat"}]


def test_keeps_words_that_recur_in_the_passages():
    words = [" tour", "Tour", "ツアー"]
    assert related_words(words, PASSAGES) == words


def test_hides_words_unrelated_to_the_passages():
    assert related_words(["contenido", " hdr", " voren"], PASSAGES) == []


def test_one_match_or_common_words_are_not_enough():
    assert related_words([" tour", " and", " the", "And"], PASSAGES) == []


def test_part_of_a_longer_word_is_not_a_match():
    assert related_words(["oat", "our", "uid"], PASSAGES) == []
