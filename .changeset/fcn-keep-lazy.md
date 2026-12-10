---
"everystate": patch
---

An error in a function that TLC evaluates keep-lazy (the function of `f[x]`, and what that value is made of) now exits with the error's own status 255, as TLC does, when the function is built by itself (a variable's value, applied, or the left side of `=`), instead of 75 "TLC was unable to fingerprint"; inside a tuple, set or record it stays 75, as in TLC. The states generated before such an error are counted as TLC counts them.
