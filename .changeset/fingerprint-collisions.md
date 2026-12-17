---
"everystate": patch
---

Fixed: a check could miss states, and so report no error where TLC finds one (since 0.4.4). Some different sets of integers, tuples, sequences and functions on integers had the same fingerprint, far more often than the printed estimate says: `{121, 137}` and `{32, 222}`, or `<<23, 33, 17, 29>>` and `<<40, 19, 37, 10>>`. Run again the checks whose states hold such values. `TLCExt!TLCFP` of a set, tuple, record or function gives other numbers than before.
