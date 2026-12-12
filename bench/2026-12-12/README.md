# Runs of 2026-12-12

Raw rows of the comparison in BENCHMARK.md ("everystate 0.4.11 against manyan and tla-ts"). The fields, models and commands are those of [2026-12-10](../2026-12-10/README.md); manyan and tla-ts are the same builds.

everystate is main at fce90c9 (after #216). The EWD840 rows were run again with the fix that finds the initial states again in one pass, which only changes a check of temporal properties with workers; the other models have none. Before it, EWD840 with 4 workers took 544 s.

The three checkers were run model by model, one after another, so they saw the same load.
