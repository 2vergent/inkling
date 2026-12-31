# ADR-5: Concepts come from Gemma Scope 2, at layers 5, 9, 12 and 15

Area: Model and data

**Working choice.** 16,000 concepts per layer, shown as Early, Middle, Late and Final.
- **Why:** single neurons respond to many unrelated things, while these concepts are more readable. Neuronpedia publishes labels for these four of the 18 layers only.
- **Evidence:** 16 sampled readings were within about 1% of Neuronpedia's values (`scripts/check_against_neuronpedia.py`).
