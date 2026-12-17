---
"everystate": patch
---

The faster check of refinement properties keeps TLC's order of strings: it is not used for a substitution that may make a string (`ToString`, `\o`, `Tail`, `SubSeq` and a few operators of SequencesExt).
