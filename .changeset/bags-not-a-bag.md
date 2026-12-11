---
"everystate": patch
---

The Bags operators treat a function that is not a bag (a count that is 0 or not a number) as TLC does. `BagIn(1, 1 :> 0)` is FALSE (it was TRUE), `BagUnion` of a one-element set is that element and `BagUnion` and `BagOfAll` keep a count of 0 (`BagUnion({1 :> 0, 2 :> 1})` is `<<0, 1>>`, it was `(2 :> 1)`), `BagOfAll` reports an overflow of the sum, and `BagCardinality`, `(+)`, and `BagIn` and `CopiesIn` of an element whose count is not a number are errors in TLC's words where they gave a value.
