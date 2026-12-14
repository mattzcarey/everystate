# Runs of 2026-12-14

Raw rows of the comparison in BENCHMARK.md ("everystate 0.4.12 against the checkers of the FuzzTLA list"). The fields are those of [2026-12-10](../2026-12-10/README.md), and so are the commands. Java TLC was not run: the pinned jar was not available.

| Checker | Version | Commit |
|---|---|---|
| everystate | 0.4.12 | e89e0c5 |
| manyan | 0.21.0 | 7d0b682 |
| tla-ts | 0.0.17, run by bun 1.4.4 | 66e7f84 |
| tlc-rs | tla-cli 0.2.0 | 860448a |
| tla-rs | 0.24.11 (no lockfile; dependencies resolved on the day) | 9438572 |
| tlx | 0.2.1, with `-tlc` | 1140ecb |
| warpspec | 0.1.0, `--cpu` | 6ba9097 |

The models are from tlaplus/Examples at 334c398, except Queue, Philosophers and Commit, which are tla-ts's benchmark models:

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
| ewdlive1 | EWD840, N = 7, PROPERTY Liveness (the model of 2026-12-10) |
| ewdlive | EWD840, N = 7, PROPERTIES Liveness and TDSpec |
| philo7 | Philosophers with Count = 7 |

Notes:
- The Bakery-Boulangerie and ewdlive rows are a second pass, after TLAPS.tla was added to those directories; without it manyan, tla-ts, tlc-rs and tlx cannot load the model.
- btree needs the CommunityModules module Relation, which was not put in the directory, as on 2026-12-10: manyan, tla-ts and tlc-rs stop there.
- warpspec's builds were made beforehand and are not timed. warpspec runs out of memory generating MCbtree.
- Each process was started directly. Wall time is measured around `wait4`, and peak RSS is the direct child's (`ru_maxrss`). The timeout is 600 s, or 900 s for philo7. Each configuration ran 3 times, or once when the first run took over 60 s.
- Machine: Intel Xeon @ 2.30 GHz, 4 cores, 15 GB, Linux 6.18 (Firecracker VM). Nothing else ran during the runs; the load average was 0.5 to 3.5.
