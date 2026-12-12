---
"everystate": patch
---

Fairness over a next-state relation with many actions no longer takes quadratic time to set up when the actions differ by numbers, strings, Booleans or model values (such as `\E p \in Procs`): a spec whose `Next` splits into 20,000 actions with `WF_x(Next)` now starts its search after 0.08 s instead of 6 s, and one with 70,000 actions after 0.3 s instead of more than a minute. Actions told apart only by tuples, records, sets or functions are still compared one by one. Results are unchanged.
