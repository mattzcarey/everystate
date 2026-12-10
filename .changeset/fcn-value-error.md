---
"everystate": patch
---

An error in the body of a function constructor, such as `Head(<<>>)` passed to `Variant`, now ends the run as in TLC: after the error and the behaviour, "TLC was unable to fingerprint" with the reason, and exit status 75 (it was 255, or 14 for `Assert`). A constructor applied where it is written keeps the error's own status, as in TLC.
