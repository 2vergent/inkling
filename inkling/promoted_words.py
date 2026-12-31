"""Decides whether the words a concept promotes would make sense to a visitor."""

import re

WORD = re.compile(r"[^\W\d_]{3,}")
TOO_COMMON = {"and", "the", "for", "with", "that", "from", "any", "all", "you", "are"}
WORDS_SHOWN = 8
MIN_SHARED = 2


def related_words(promotes: list[str], passages: list[dict[str, str]]) -> list[str]:
    """The strongest promoted words, or none when they have nothing to do with the passages.

    Most concepts act through later ones, so their direct word list is noise. Spelling variants
    count separately: "Tour" and " tour" both ranking high is good evidence.
    """
    text = " ".join("".join(passage.values()) for passage in passages).lower()
    in_passages = set(WORD.findall(text)) - TOO_COMMON
    strongest = promotes[:WORDS_SHOWN]
    shared = sum(word.strip().lower() in in_passages for word in strongest)
    return strongest if shared >= MIN_SHARED else []
