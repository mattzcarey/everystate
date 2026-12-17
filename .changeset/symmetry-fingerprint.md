---
"everystate": patch
---

Models with SYMMETRY (and no VIEW) are checked faster and in less memory, the more so the more permutations there are: the permuted states are no longer built to tell which states are symmetric. Also fixed: a state was counted twice, where TLC counts it once, when a variable held the same set written in two ways (`SUBSET {p}` and `{{}, {p}}`).
