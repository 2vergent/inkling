"""Finding the question among the chat markers, and cutting text into the pieces the model wrote."""

from inkling.prompt import PiecewiseText, question_span

MARKERS = {"<bos>": 2, "<start_of_turn>": 105, "<end_of_turn>": 106}


class Tokenizer:
    """Like Gemma's: a leading space on the first piece is dropped, and bytes decode only once whole."""

    def __init__(self, pieces: dict[int, bytes]):
        self.pieces = pieces

    def convert_tokens_to_ids(self, token: str) -> int:
        return MARKERS[token]

    def decode(self, tokens: list[int]) -> str:
        return b"".join(self.pieces[token] for token in tokens).decode("utf-8", errors="replace").lstrip(" ")


def chat(*question: int) -> list[int]:
    """<bos><start_of_turn>user\\n QUESTION <end_of_turn>\\n<start_of_turn>model\\n"""
    return [2, 105, 1, 10, *question, 106, 10, 105, 3, 10]


def test_the_question_sits_between_the_user_marker_and_its_end():
    ids = chat(500, 501, 502)
    start, end = question_span(Tokenizer({}), ids)
    assert ids[start:end] == [500, 501, 502]


def test_an_end_marker_typed_inside_the_question_stays_part_of_it():
    ids = chat(500, 106, 501)
    start, end = question_span(Tokenizer({}), ids)
    assert ids[start:end] == [500, 106, 501]


def test_each_piece_keeps_the_space_in_front_of_it_even_at_the_start():
    text = PiecewiseText(Tokenizer({1: b" The", 2: b" cat", 3: b"."}))
    assert [text.add(token) for token in (1, 2, 3)] == ["The", " cat", "."]


def test_a_character_spread_over_several_pieces_appears_whole_on_the_last_one():
    hieroglyph = "\U00013000".encode()
    pieces = {1: b" A", 2: hieroglyph[:2], 3: hieroglyph[2:3], 4: hieroglyph[3:], 5: b" B"}
    text = PiecewiseText(Tokenizer(pieces))
    assert [text.add(token) for token in (1, 2, 3, 4, 5)] == ["A", "", "", "\U00013000", " B"]
