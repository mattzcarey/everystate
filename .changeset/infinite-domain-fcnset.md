---
"everystate": patch
---

A set of functions from an infinite set such as `Nat`, `Int` or `STRING` into a set of at most one element is counted, compared and tested as TLC does: `Cardinality([Nat -> {1}])` is 1, `[Nat -> {1}] = [Nat -> {1}]` is TRUE and `[Nat -> {}] = {}` is TRUE, where these were errors or FALSE. Where TLC refuses such a set (enumerating `[Nat -> {1}]`, for example), the error now uses TLC's words.
