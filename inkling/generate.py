"""Runs the model one word piece at a time and reports what happened inside for each."""

import copy
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Literal

import torch

from inkling.concepts import (
    ActiveConcept,
    ConceptDictionary,
    ConceptInfo,
    Coverage,
    active_concepts,
    coverage,
    distinct_labels,
)
from inkling.layer_taps import LayerTaps, Nudge
from inkling.links import (
    Effects,
    Link,
    choose_story,
    links_between,
    relative_loss,
    remaining_links,
    strongest_links,
)
from inkling.look_back import Leaning, LookBack, question_words

# Only strong concepts can be main ones, however large a faint one's effect.
CONTENDERS_PER_LAYER = 6
SHOWN_PER_LAYER = 2
# Room for the model to finish a short story or explanation by itself.
MAX_ANSWER_TOKENS = 160


@dataclass(frozen=True)
class Steering:
    layer: int
    index: int
    # Multiple of the concept's strongest known activation; 0 switches it off.
    level: float


@dataclass(frozen=True)
class Guess:
    text: str
    probability: float


@dataclass(frozen=True)
class PromptPiece:
    """One piece of what the model is given: the question, or a marker saying who is speaking."""

    role: Literal["marker", "question"]
    text: str
    id: int


@dataclass(frozen=True)
class Frame:
    """One word piece being read or written, with the concepts and links behind it."""

    phase: Literal["reading", "answering"]
    text: str
    # The number that stands for this piece in the model's vocabulary.
    piece_id: int
    # How many pieces the model had read by this step, markers included.
    seen: int
    guesses: list[Guess]
    concepts: list[ActiveConcept]
    links: list[Link]
    # Everything else that was active, with the strongest link of each.
    also_active: list[ActiveConcept]
    side_links: list[Link]
    # Every other measurable link; ends are places in `concepts` followed by `also_active`.
    other_links: list[tuple[int, int | None, float]]
    # Averaged over the tapped layers.
    coverage: Coverage
    # While reading, which question word this piece belongs to; None for punctuation.
    question_word: int | None
    # While answering, the question words this one depended on.
    leaned_on: list[Leaning]


def encode_prompt(tokenizer, prompt: str) -> torch.Tensor:
    return tokenizer.apply_chat_template(
        [{"role": "user", "content": prompt}],
        add_generation_prompt=True,
        return_tensors="pt",
        return_dict=True,
    )["input_ids"]


def question_span(tokenizer, ids: list[int]) -> tuple[int, int]:
    """Where the user's own words sit between the chat markers."""
    # The question follows "<start_of_turn>", "user" and a line break.
    start = ids.index(tokenizer.convert_tokens_to_ids("<start_of_turn>")) + 3
    end_marker = tokenizer.convert_tokens_to_ids("<end_of_turn>")
    # Search from the back, because the user may have typed the marker themselves.
    return start, len(ids) - 1 - ids[::-1].index(end_marker)


class Brain:
    def __init__(
        self,
        tokenizer,
        model,
        dictionaries: dict[int, ConceptDictionary],
        catalogue: dict[int, dict[int, ConceptInfo]],
    ):
        self.tokenizer = tokenizer
        self.model = model
        self.dictionaries = dictionaries
        self.catalogue = catalogue

    def prompt_pieces(self, prompt: str) -> list[PromptPiece]:
        """Everything the model reads before it answers."""
        ids = encode_prompt(self.tokenizer, prompt)[0].tolist()
        start, end = question_span(self.tokenizer, ids)
        question = _PiecewiseText(self.tokenizer)
        return [
            PromptPiece("question", question.add(token), token)
            if start <= position < end
            else PromptPiece("marker", self.tokenizer.decode([token]), token)
            for position, token in enumerate(ids)
        ]

    @torch.inference_mode()
    def think(self, prompt: str, max_tokens: int, steering: Steering | None = None) -> Iterator[Frame]:
        """Yields a frame per question word, then per answer word.

        Steered runs skip the reading frames, since the question was already shown.
        Decoding is greedy, so any change in the answer is caused by the steering.
        """
        ids = encode_prompt(self.tokenizer, prompt)
        start, end = question_span(self.tokenizer, ids[0].tolist())
        pieces = [piece.text for piece in self.prompt_pieces(prompt)[start:end]]
        words = question_words(pieces)
        with LayerTaps(self.model, self.dictionaries, self._nudge_for(steering)) as taps:
            if steering:
                cache = self._advance(ids[:, :-1], None).past_key_values
            else:
                cache = self._advance(ids[:, :start], None).past_key_values
                word_of = {piece: position for position, word in enumerate(words) for piece in word.pieces}
                for i, piece in enumerate(pieces):
                    token = ids[:, start + i : start + i + 1]
                    yield self._examine(taps, token, cache, piece, start + i + 1, word_of.get(i))
                cache = self._advance(ids[:, end:-1], cache).past_key_values
            look_back = LookBack(self.model, ids[:, :-1], words, start)
            yield from self._answer(taps, ids, cache, look_back, max_tokens)

    def _answer(
        self, taps: LayerTaps, ids: torch.Tensor, cache, look_back: LookBack, max_tokens: int
    ) -> Iterator[Frame]:
        ends = self.model.generation_config.eos_token_id
        ends = set(ends if isinstance(ends, list) else [ends])
        answer = _PiecewiseText(self.tokenizer)
        token = ids[:, -1:]
        for seen in range(ids.shape[1], ids.shape[1] + max_tokens):
            before = copy.deepcopy(cache)
            scores = self._advance(token, cache).logits[0, -1]
            chosen = int(scores.argmax())
            if chosen in ends:
                return
            # Before the look-back, whose runs overwrite what the taps recorded.
            active = self._read_concepts(taps)
            covered = self._measure_coverage(taps, active)
            effects = self._switch_off_each(taps, token, before, active, scores, chosen)
            leaned_on = look_back.step(token, scores, chosen)
            guesses = self._top_guesses(scores)
            yield self._frame(
                "answering",
                answer.add(chosen),
                chosen,
                seen,
                guesses,
                active,
                covered,
                effects,
                None,
                leaned_on,
            )
            token = torch.tensor([[chosen]])

    def _examine(
        self, taps: LayerTaps, token: torch.Tensor, cache, text: str, seen: int, question_word: int | None
    ) -> Frame:
        before = copy.deepcopy(cache)
        self._advance(token, cache)
        active = self._read_concepts(taps)
        covered = self._measure_coverage(taps, active)
        effects = self._switch_off_each(taps, token, before, active, None, None)
        return self._frame("reading", text, int(token), seen, [], active, covered, effects, question_word, [])

    def _advance(self, ids: torch.Tensor, cache):
        """Runs `ids` through the model; `cache` is extended in place."""
        return self.model(input_ids=ids, past_key_values=cache, use_cache=True)

    def _read_concepts(self, taps: LayerTaps) -> list[ActiveConcept]:
        return [
            concept
            for layer, dictionary in self.dictionaries.items()
            for concept in active_concepts(
                layer, dictionary.encode(taps.recorded[layer][0]), self.catalogue[layer]
            )
        ]

    def _measure_coverage(self, taps: LayerTaps, active: list[ActiveConcept]) -> Coverage:
        layers = [
            coverage(dictionary, taps.recorded[layer][0], [c for c in active if c.layer == layer])
            for layer, dictionary in self.dictionaries.items()
        ]
        return Coverage(
            shown=round(sum(layer.shown for layer in layers) / len(layers), 3),
            extracted=round(sum(layer.extracted for layer in layers) / len(layers), 3),
        )

    def _switch_off_each(
        self, taps: LayerTaps, token: torch.Tensor, before, candidates: list[ActiveConcept], scores, chosen
    ) -> Effects:
        """Replays this one step with each candidate removed in turn, as a single batch."""
        count = len(candidates)
        on_concepts = torch.zeros(count, count)
        if not count:
            return Effects(on_concepts, None if scores is None else torch.zeros(0))
        before.batch_repeat_interleave(count)
        taps.switched_off = candidates
        try:
            replay = self._advance(token.expand(count, -1), before).logits[:, -1]
        finally:
            taps.switched_off = []
        for layer, dictionary in self.dictionaries.items():
            targets = [i for i, c in enumerate(candidates) if c.layer == layer]
            earlier = [i for i, c in enumerate(candidates) if c.layer < layer]
            if not targets or not earlier:
                continue
            after = dictionary.encode(taps.recorded[layer][earlier])[
                :, [candidates[i].index for i in targets]
            ]
            original = torch.tensor([candidates[i].activation for i in targets])
            on_concepts[torch.tensor(earlier)[:, None], torch.tensor(targets)] = relative_loss(
                original, after
            )
        if scores is None:
            return Effects(on_concepts, None)
        on_word = relative_loss(scores.softmax(-1)[chosen], replay.softmax(-1)[:, chosen])
        return Effects(on_concepts, on_word)

    def _frame(
        self,
        phase,
        text: str,
        piece_id: int,
        seen: int,
        guesses: list[Guess],
        active: list[ActiveConcept],
        covered: Coverage,
        effects: Effects,
        question_word: int | None,
        leaned_on: list[Leaning],
    ) -> Frame:
        contenders = {
            concept.key
            for layer in self.dictionaries
            for concept in distinct_labels([c for c in active if c.layer == layer])[:CONTENDERS_PER_LAYER]
        }
        eligible = [i for i, concept in enumerate(active) if concept.key in contenders]
        story = choose_story(active, effects, SHOWN_PER_LAYER, eligible)
        others = [i for i in range(len(active)) if i not in story]
        links = links_between(active, effects, story)
        side_links = strongest_links(active, effects, others)
        return Frame(
            phase=phase,
            text=text,
            piece_id=piece_id,
            seen=seen,
            guesses=guesses,
            concepts=[active[i] for i in story],
            links=links,
            also_active=[active[i] for i in others],
            side_links=side_links,
            other_links=remaining_links(active, effects, story + others, links + side_links),
            coverage=covered,
            question_word=question_word,
            leaned_on=leaned_on,
        )

    def _nudge_for(self, steering: Steering | None) -> Nudge | None:
        if steering is None:
            return None
        strongest = self.catalogue[steering.layer][steering.index].max_activation
        return Nudge(steering.layer, steering.index, steering.level * strongest)

    def _top_guesses(self, scores: torch.Tensor, count: int = 5) -> list[Guess]:
        top = scores.softmax(dim=-1).topk(count)
        return [
            Guess(text=self.tokenizer.decode([token]), probability=probability)
            for token, probability in zip(top.indices.tolist(), top.values.tolist(), strict=True)
        ]


class _PiecewiseText:
    """Splits text into the part each token added, keeping spaces and multi-token characters."""

    def __init__(self, tokenizer):
        self._tokenizer = tokenizer
        self._tokens: list[int] = []

    def add(self, token: int) -> str:
        before = self._tokenizer.decode(self._tokens)
        self._tokens.append(token)
        return self._tokenizer.decode(self._tokens)[len(before) :]
