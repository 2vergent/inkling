from inkling.passages import without_markers


def test_strips_markers_with_their_speaker():
    passage = {
        "before": "<bos><start_of_turn>user\nHi<end_of_turn>\n<start_of_turn>model\nIn",
        "peak": " Vienna",
        "after": ", Austria.<end_of_turn>\n",
    }
    assert without_markers(passage) == {"before": " Hi In", "peak": " Vienna", "after": ", Austria. "}


def test_keeps_html_and_ordinary_words():
    passage = {"before": "<div> the user", "peak": " model", "after": "</div> <vector>"}
    assert without_markers(passage) == passage


def test_a_highlighted_marker_is_put_in_words():
    passage = {"before": "Bye.", "peak": "<end_of_turn>", "after": "\n"}
    assert without_markers(passage)["peak"] == " (end of a message) "
