"""Human names for the regions found by clustering, in cluster order.

The clusters come from the data; only these names are chosen by hand, after reading the
sample labels that build_catalogue prints. Re-check them if the seed, count or data changes.
"""

REGION_NAMES = {
    "270m": [
        "Lists & layout",
        "Code",
        "Names & word parts",
        "Errors & problems",
        "Ideas & goals",
        "Numbers & time",
        "What comes next",
        "Places & everyday life",
        "Tools & technology",
        "Little words",
    ],
    "1b": [
        "Everyday phrases",
        "Asking & explaining",
        "Links & websites",
        "Names & word parts",
        "Things & lists",
        "Code",
        "Numbers & time",
        "Work & technology",
        "Maths & measuring",
        "Health & support",
    ],
}
