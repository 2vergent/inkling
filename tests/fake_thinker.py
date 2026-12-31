"""A stand-in for the model that answers with scripted word pieces, so the API runs in milliseconds."""

from collections.abc import Iterator
from dataclasses import dataclass, field

from inkling.concepts import ConceptInfo, Coverage
from inkling.generate import Frame, PromptPiece, Steering


def frame(phase: str, text: str) -> Frame:
    return Frame(
        phase=phase,
        text=text,
        piece_id=0,
        seen=0,
        guesses=[],
        concepts=[],
        links=[],
        also_active=[],
        side_links=[],
        other_links=[],
        coverage=Coverage(shown=0.0, extracted=0.0),
        question_word=None,
        leaned_on=[],
    )


@dataclass
class FakeThinker:
    """Reads the question as one piece per word, then answers with `answer`, one piece per word."""

    answer: list[str]
    catalogue: dict[int, dict[int, ConceptInfo]] = field(
        default_factory=lambda: {5: {7: ConceptInfo("France and Paris", 20.0)}}
    )
    steering_received: list[Steering | None] = field(default_factory=list)
    # Set once the frames generator has been closed, whether finished or abandoned.
    closed: bool = False

    def prompt_pieces(self, prompt: str) -> list[PromptPiece]:
        words = [PromptPiece("question", word, number) for number, word in enumerate(prompt.split())]
        return [PromptPiece("marker", "<bos>", 2), *words]

    def think(self, prompt: str, max_tokens: int, steering: Steering | None = None) -> Iterator[Frame]:
        self.steering_received.append(steering)
        try:
            if steering is None:
                for word in prompt.split():
                    yield frame("reading", word)
            for word in self.answer[:max_tokens]:
                yield frame("answering", word)
        finally:
            self.closed = True
