---
"everystate": patch
---

A configuration file that names no INIT, NEXT or SPECIFICATION for a module with variables, or that cannot be read (a directory in its place), is now an error with exit status 151 as in TLC; it used to end with "No error has been found" without checking anything. Without a next-state action (INIT and no NEXT, or a SPECIFICATION without `[][Next]_vars`) the status is TLC's: 151 when an invariant or a temporal property needs the steps, otherwise 75 ("No next state actions defined") after the initial states. Two cases still differ from TLC, which does not report the missing actions in them: no initial state at all, and `-simulate`.
