---
"everystate": patch
---

Several workers take less memory and time with temporal properties: a check during the search no longer holds the whole queue as values, finds its states again step by step or evaluates every fairness condition on every step, and the workers' results are merged as they arrive. A violation found by a worker no longer makes memory jump, and an evaluation error in a safety-shaped temporal property no longer crashes a run with workers. Results and output are those of one worker.

An error in a fairness condition that the check does not need to evaluate is now unreported with several workers too, as it already was with one (TLC reports it).
