---
"everystate": patch
---

A parameter, bound name, `LET` definition or definition that reuses a name in scope is now an error, as in TLC (`Multiply-defined symbol 'S'` or `Operator S already defined or declared`, exit 150; #236). A specification that has only ever been run with everystate may need a name changed; the error lists each one in the module with its position.
