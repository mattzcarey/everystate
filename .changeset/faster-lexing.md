---
"everystate": patch
---

Specs load faster: the lexer reads the source as bytes instead of first copying it into characters, finds symbols by their first character, and the string and name tables hash with a fast hash instead of SipHash. Tokens, string order, errors and their positions are unchanged. Loading a spec that extends FiniteSetsExt, Folds, Functions and SequencesExt takes 8.1 M instructions instead of 14.5 M (4.6 ms instead of 6.1 ms), one extending TLAPS, NaturalsInduction and WellFoundedInduction 7.8 M instead of 14.0 M (4.7 ms instead of 5.8 ms; medians of 25 interleaved runs).
