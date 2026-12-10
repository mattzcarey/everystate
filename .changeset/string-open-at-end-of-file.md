---
"everystate": patch
---

A module that ends inside a string literal (`A == "abc` as the last characters of the file, or a backslash as the very last one) is reported as a parse error with exit status 150, as in TLC. It made everystate abort with a Rust panic (exit status 134, and no JSON object with `-json`).
