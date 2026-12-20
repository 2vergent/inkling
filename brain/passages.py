"""Makes stored passages readable: the model's chat markers mean nothing to a visitor."""

import re

# A turn starts with its speaker on a line of its own, which belongs to the marker.
MARKERS = re.compile(r"(?:<bos>|<end_of_turn>\n?|<start_of_turn>(?:(?:user|model)(?:\n|$))?)+")
# When a marker is itself what woke the concept, removing it would leave nothing to highlight.
MARKER_AS_PEAK = {
    "<start_of_turn>": " (start of a message) ",
    "<end_of_turn>": " (end of a message) ",
}


def without_markers(passage: dict[str, str]) -> dict[str, str]:
    return {
        "before": MARKERS.sub(" ", passage["before"]),
        "peak": MARKER_AS_PEAK.get(passage["peak"], passage["peak"]),
        "after": MARKERS.sub(" ", passage["after"]),
    }
