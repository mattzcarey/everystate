---
"everystate": patch
---

An error that is caught (by `AssertError`, for example) no longer counts towards the depth of operator calls. A specification that caught some 6000 errors in one evaluation had its assumption reported false, with "exceeded the maximum recursion depth" as the error caught, where TLC finds no error.
