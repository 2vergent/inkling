"""Measures which question words each answer word depended on, by hiding them one at a time."""

import unicodedata
from dataclasses import dataclass

import torch

from inkling.links import MIN_EFFECT, relative_loss


@dataclass(frozen=True)
class QuestionWord:
    text: str
    # Which of the question's pieces make up the word.
    pieces: range


@dataclass(frozen=True)
class Leaning:
    # Position among the question's words.
    word: int
    text: str
    # Share of the answer word's probability lost when this word is hidden.
    effect: float


def question_words(pieces: list[str]) -> list[QuestionWord]:
    """Groups word pieces into whole words, without the punctuation around them."""
    starts = [i for i in range(len(pieces)) if _starts_word(pieces, i)]
    words = []
    for start, end in zip(starts, starts[1:] + [len(pieces)], strict=True):
        while start < end and _is_punctuation(pieces[start]):
            start += 1
        while start < end and _is_punctuation(pieces[end - 1]):
            end -= 1
        if start < end:
            words.append(QuestionWord("".join(pieces[start:end]).strip(), range(start, end)))
    return words


def _starts_word(pieces: list[str], i: int) -> bool:
    """An empty piece holds the start of a character that a later piece completes, so it joins that word."""
    if i == 0:
        return True
    if pieces[i - 1] == "":
        return False
    shown = next((piece for piece in pieces[i:] if piece), "")
    return shown[:1].isspace() or pieces[i - 1][-1:].isspace()


def _is_punctuation(piece: str) -> bool:
    """Symbols such as "+" and emoji carry meaning, so they count as words."""
    return piece != "" and all(unicodedata.category(character)[0] in "PZC" for character in piece)


def leanings(words: list[QuestionWord], effects: list[float]) -> list[Leaning]:
    return [
        Leaning(position, word.text, round(effect, 3))
        for position, (word, effect) in enumerate(zip(words, effects, strict=True))
        if effect >= MIN_EFFECT
    ]


class LookBack:
    """One parallel run of the model per question word, each never having seen that word.

    Hiding a word only at the current step would miss what earlier steps already took from it.
    """

    def __init__(self, model, ids: torch.Tensor, words: list[QuestionWord], question_start: int):
        """`ids` is everything the model reads before the first step."""
        self._model = model
        self._words = words
        self._visible = torch.ones(len(words), ids.shape[1], dtype=torch.long)
        self._cache = None
        for row, word in enumerate(words):
            self._visible[row, question_start + word.pieces.start : question_start + word.pieces.stop] = 0
        if words:
            self._run(ids, self._visible)

    def step(self, token: torch.Tensor, scores: torch.Tensor, chosen: int) -> list[Leaning]:
        """Feeds `token` to every run and compares them with the real one, which chose `chosen`."""
        if not self._words:
            return []
        self._visible = torch.cat([self._visible, torch.ones(len(self._words), 1, dtype=torch.long)], dim=1)
        hidden_scores = self._run(token, self._visible)
        effects = relative_loss(scores.softmax(-1)[chosen], hidden_scores.softmax(-1)[:, chosen])
        return leanings(self._words, effects.tolist())

    def _run(self, ids: torch.Tensor, visible: torch.Tensor) -> torch.Tensor:
        rows, seen = visible.shape
        # Explicit positions keep the hidden word's gap, so only its content goes missing.
        positions = torch.arange(seen - ids.shape[1], seen).expand(rows, -1)
        output = self._model(
            input_ids=ids.expand(rows, -1),
            attention_mask=visible,
            position_ids=positions,
            past_key_values=self._cache,
            use_cache=True,
            logits_to_keep=1,
        )
        self._cache = output.past_key_values
        return output.logits[:, -1]
