"""Records a model's answers to the questions in web/src/recordedQuestions.json, for the page to play.

Run: python -m scripts.record_answers [270m | 1b] [question id ...]   (every question by default)
"""

import json
import sys

from inkling.answer_events import answer_events
from inkling.assets import (
    MODELS,
    PAGE_FILES,
    REPO_ROOT,
    load_catalogue,
    load_dictionaries,
    load_language_model,
)
from inkling.generate import MAX_ANSWER_TOKENS, Brain

QUESTIONS_PATH = REPO_ROOT / "web" / "src" / "recordedQuestions.json"


def main(model_name: str, *wanted: str) -> None:
    questions = {entry["id"]: entry["question"] for entry in json.loads(QUESTIONS_PATH.read_text("utf-8"))}
    if unknown := set(wanted) - questions.keys():
        raise SystemExit(
            f"No question called {sorted(unknown)} in {QUESTIONS_PATH}; expected {list(questions)}"
        )
    studied = MODELS[model_name]
    brain = Brain(*load_language_model(studied), load_dictionaries(studied), load_catalogue(studied))
    folder = PAGE_FILES / "recordings"
    folder.mkdir(parents=True, exist_ok=True)
    for name in wanted or questions:
        lines = list(answer_events(brain, questions[name], MAX_ANSWER_TOKENS))
        path = folder / f"{name}-{studied.name}.jsonl"
        path.write_text("".join(lines), encoding="utf-8", newline="\n")
        answer = "".join(
            event["text"] for event in map(json.loads, lines) if event.get("phase") == "answering"
        )
        print(
            f"{path.name}: {path.stat().st_size // 1024} KB, {json.loads(lines[-1])['seconds']} s, {answer!r}"
        )


if __name__ == "__main__":
    main(*sys.argv[1:])
