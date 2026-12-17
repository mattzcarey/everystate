---
"everystate": patch
---

Models with SYMMETRY (and no VIEW) use the same search as models without it, which keeps each distinct value once and does not evaluate an invariant again on values it has seen. Most take less time and memory; one with a large value that is new in nearly every state (a log) takes more memory, as it does without SYMMETRY. With one worker, with or without SYMMETRY, a variable that holds an interval (`1..n`) is no longer kept for every state to the end of the run.
