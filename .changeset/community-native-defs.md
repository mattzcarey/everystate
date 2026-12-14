---
"everystate": patch
---

Five CommunityModules operators that TLC evaluates from their TLA+ definitions are now computed natively where the result is certainly the definition's, and given to the definition otherwise, so values, errors and output are unchanged: `VectorClocks!IsCausalOrder`, `Bitwise!^^`, and `SequencesExt!SubSeqs`, `IndexFirstSubSeq` and `ReplaceSubSeqAt`. `FiniteSetsExt!Quantify` goes through an interval without building it. The upstream VectorClocksTests runs in 36 ms instead of 13.8 s, BitwiseTests in 367 ms instead of 700 ms and SequencesExtTests in 763 ms instead of 854 ms (medians of 10 runs).
