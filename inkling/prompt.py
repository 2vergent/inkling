"""How a question is wrapped in chat markers for the model, and cut back into readable pieces."""

import torch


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


# What the tokenizer decodes the first bytes of an unfinished character to.
UNFINISHED = "\ufffd"


class PiecewiseText:
    """Splits text into the part each token added, keeping spaces and multi-token characters."""

    def __init__(self, tokenizer):
        self._tokenizer = tokenizer
        self._tokens: list[int] = []
        self._shown = 0

    def add(self, token: int) -> str:
        """The text this token added; empty while it holds only part of a character."""
        self._tokens.append(token)
        # Decoding everything again keeps the spaces a tokenizer drops at the start of a text.
        text = self._tokenizer.decode(self._tokens)
        if text.endswith(UNFINISHED):
            return ""
        piece = text[self._shown :]
        self._shown = len(text)
        return piece
