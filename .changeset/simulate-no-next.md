---
"everystate": patch
---

`-simulate` and `-generate` no longer ask for a next-state action, as TLC's simulator does not: with INIT alone, or a SPECIFICATION without `[][Next]_vars`, a behaviour is an initial state, reported as a deadlock (exit status 11) unless CHECK_DEADLOCK is FALSE (status 0). It ended with "No next state actions defined", status 75.
