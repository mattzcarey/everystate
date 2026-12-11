---
"everystate": patch
---

An unknown operator or a wrong number of arguments in the statement of a `THEOREM`, `LEMMA`, `PROPOSITION` or `COROLLARY` is reported as SANY reports it (exit status 150), with a name before the statement or without: `THEOREM Foo = 1` with no `Foo` was accepted and the model checked. Errors inside an `ASSUME ... PROVE` or inside a proof are still not reported, nor are errors in a statement that refers to a part of an `ASSUME ... PROVE` theorem (`T!1`).
