from inkling.look_back import leanings, question_words


def grouped(pieces):
    return [(word.text, list(word.pieces)) for word in question_words(pieces)]


def test_split_words_are_put_back_together():
    assert grouped(["Is", " Barn", "aby", " don", "'", "t"]) == [
        ("Is", [0]),
        ("Barnaby", [1, 2]),
        ("don't", [3, 4, 5]),
    ]


def test_a_lone_space_or_line_break_starts_a_new_word():
    assert grouped(["is", " ", "7", "\n", "plus"]) == [("is", [0]), ("7", [2]), ("plus", [4])]


def test_punctuation_is_left_out_but_symbols_with_meaning_stay():
    assert grouped([' "', "sky", '"', "?", " +", " 🙂", " ..."]) == [("sky", [1]), ("+", [4]), ("🙂", [5])]
    assert question_words(["?", "!"]) == []


def test_a_character_split_over_several_pieces_stays_whole():
    # The pieces before the last hold part of the character and show nothing until it is complete.
    assert grouped(["Is", "", "", " \U00013000", "?"]) == [("Is", [0]), ("\U00013000", [1, 2, 3])]
    assert grouped(["Hi ", "", "\U00013000"]) == [("Hi", [0]), ("\U00013000", [1, 2])]


def test_effects_too_small_to_matter_are_dropped():
    words = question_words(["a", " dog", " ran", " off"])
    kept = leanings(words, [0.049, 0.9, -0.8, 0.05])
    assert [(leaning.word, leaning.text, leaning.effect) for leaning in kept] == [
        (1, "dog", 0.9),
        (3, "off", 0.05),
    ]
