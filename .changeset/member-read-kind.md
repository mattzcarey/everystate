---
"everystate": patch
---

The step cache no longer takes a test `c \in var` made while `var` held a set as answered for a later state where `var` holds a tuple, a record or a function (nor `BagIn(c, var)` on a bag for a state where `var` holds a set): such a model ended without an error where TLC reports one (exit 75, or 255 for BagIn).
