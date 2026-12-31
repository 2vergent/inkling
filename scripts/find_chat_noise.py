"""Finds concepts that fire because of the chat format, whatever the question is about.

They would light up on every answer and explain nothing, so the catalogue leaves them out.
Run: python -m scripts.find_chat_noise [270m | 1b]
"""

import json
import sys
from collections import Counter

import torch

from inkling.assets import MODELS, load_dictionaries, load_language_model
from inkling.generate import encode_prompt, question_span

PROMPTS = [
    "What is the capital of Japan?",
    "Who painted the Mona Lisa?",
    "What is 12 times 4?",
    "Write a haiku about rain.",
    "My cat is sick and I'm worried.",
    "How do I boil an egg?",
    "Translate 'thank you' to French.",
    "Why do leaves change colour?",
    "Tell me a joke.",
    "Write a SQL query that counts users.",
    "What is a black hole?",
    "Suggest a name for my dog.",
    "How tall is Mount Everest?",
    "I got the job!",
    "Summarise the French Revolution.",
    "What should I cook tonight?",
    "Is it safe to swim after eating?",
    "Explain gravity to a child.",
    "Who won the 1998 World Cup?",
    "Give me three tips for sleeping better.",
    "What does HTTP stand for?",
    "Describe a sunset.",
    "How do vaccines work?",
    "Plan a trip to Italy.",
    "What rhymes with orange?",
    "Fix this sentence: he go home.",
    "What is the speed of light?",
    "How do I learn guitar?",
    "Are sharks dangerous?",
    "Write a polite email declining a meeting.",
]
# Firing before the first word of this share of unrelated answers means the format is the cause.
SAME_SPOT_SHARE = 0.4
# Firing on this share of unrelated words means the concept is not about any of them.
ANY_WORD_SHARE = 0.12


@torch.inference_mode()
def main(model_name: str = "270m") -> None:
    studied = MODELS[model_name]
    tokenizer, model = load_language_model(studied)
    dictionaries = load_dictionaries(studied)
    first_word, any_word, words = Counter(), Counter(), 0
    for prompt in PROMPTS:
        ids = encode_prompt(tokenizer, prompt)
        hidden = model(ids, output_hidden_states=True).hidden_states
        start, end = question_span(tokenizer, ids[0].tolist())
        words += end - start
        for layer, dictionary in dictionaries.items():
            # hidden_states[0] is the embedding, so layer N's output is at N + 1.
            active = dictionary.encode(hidden[layer + 1][0]) > 0
            first_word.update((layer, i) for i in active[-1].nonzero().flatten().tolist())
            for index, count in enumerate(active[start:end].sum(0).tolist()):
                if count:
                    any_word[layer, index] += count
    noise = {key for key, count in first_word.items() if count / len(PROMPTS) >= SAME_SPOT_SHARE}
    noise |= {key for key, count in any_word.items() if count / words >= ANY_WORD_SHARE}
    studied.chat_noise_path.write_text(json.dumps(sorted(noise)), encoding="utf-8")
    print(f"{len(noise)} noisy concepts from {len(PROMPTS)} prompts and {words} words")


if __name__ == "__main__":
    main(*sys.argv[1:])
