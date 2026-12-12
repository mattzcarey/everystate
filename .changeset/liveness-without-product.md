---
"everystate": patch
---

Checking temporal properties takes about half the memory and less time when they hold: whether the product of the state graph and a property's tableau has a component that violates the property is now decided without building that product, which is built only to print a counterexample. A model of 1.27 million states, 6.5 million steps and six branches with one worker: 580-590 MB to 274-279 MB resident at the peak, 9.5 s to 7.7 s with `-lncheck final` and 13.2 s to 9.0 s with the periodic checks; with four workers 606-632 MB to 326-340 MB. EWD840 with N = 8: 344 MB to 245 MB. Results and counterexamples are unchanged.
