---
"everystate": patch
---

A backslash operator written directly before a name, such as `x \inS` or `\Ay \in S : ...`, is read as SANY reads it: the longest operator SANY knows, then the name. Before, the whole word was one unknown operator and the specification did not parse. A backslash followed by letters that start no operator is set difference followed by a name, as in SANY, and `\neq`, which SANY does not know, is no longer read as `/=`.
