# Runs of 2026-12-09

Raw rows of the comparison in BENCHMARK.md ("Against the checkers of the FuzzTLA list"). Each row in `runs.txt` holds the following, one value per field:

| Field | Meaning |
|---|---|
| model directory | which model was run |
| checker | `es-base` is main before #161, `es-new` after it |
| `w` | number of workers |
| `best` | best wall-clock seconds |
| `rss` | peak RSS in MB |
| `rc` | exit status |
| `count` | whether the distinct count matches TLC's |
| `runs` | the wall-clock seconds of every run |
| `load` | the 1-minute load average at the start of each run |

The models are from tlaplus/Examples, run with their own .cfg files:

| Directory | Module |
|---|---|
| queue | Queue |
| GameOfLife | GameOfLife |
| philosophers | Philosophers |
| commit | Commit |
| btree | MCbtree |
| Bakery-Boulangerie | MCBakery |
| lamport_mutex | MCLamportMutex |
| transaction_commit | PaxosCommit |
| ewdlive | EWD840 with liveness, N = 7 |
| philo7 | Philosophers with Count = 7 |

Queue, Philosophers and Commit are tla-ts's benchmark models.

Commands, run in the model's directory, with W the number of workers:

```
everystate -workers W -config M.cfg M.tla
java -XX:+UseParallelGC -cp tla2tools.jar tlc2.TLC -workers W -metadir DIR -config M.cfg M.tla
manyan -workers W -config M.cfg M.tla
tlx check M.tla -tlc -config M.cfg -workers W -metadir DIR
tlc-rs -workers W -metadir DIR -config M.cfg M
tla-rs M.tla --config M.cfg --max-states 1000000000 --max-depth 1000000 [--check-liveness]
warpspec check --cpu --threads W --cache-dir DIR M.tla M.cfg
bun tla-ts/packages/tla-ts/src/cli.ts -workers W -metadir DIR -config M.cfg M.tla
```
