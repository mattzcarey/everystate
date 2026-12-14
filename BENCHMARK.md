# everystate: benchmarks

What is measured: the whole process (start-up, parsing and checking) doing an exhaustive breadth-first
check of a model, one process at a time on the machine described at the end. Every engine in a table
must report the same generated and distinct state counts for a row to count.

- Against other checkers the unit is wall-clock seconds, median of 3 runs; peak RSS is the largest of
  the runs.
- Between builds or settings of everystate the unit is CPU seconds (user + system), median of 5 runs,
  the variants run in turn within each round, because the machine is shared and CPU time drifts less.
- Single runs vary by about 4 %, medians of 5 by 2 to 3 %. A difference smaller than that is noise.

Earlier measurements, the optimisation notes and the design notes that went with them are in
[docs/history/performance.md](docs/history/performance.md); their raw runs are in `bench/history/`.

## everystate 0.4.12 against the checkers of the FuzzTLA list (2026-12-14)

The checkers and models of the next-but-one section, all run again together with everystate 0.4.12 (main at e89e0c5). Java TLC was not run because its jar was not available. The versions, the exact model directories and the raw runs are in [bench/2026-12-14](bench/2026-12-14/README.md).

Method: wall-clock seconds for the whole process, best of 3 runs (one run when the first took over 60 s). Checkers ran one after another, model by model, on a 4-core, 15 GB Linux VM with nothing else running (load average 0.5 to 3.5). Every run that finished reported TLC's distinct count. "fails" means a parse or evaluation error, a missing module, a timeout (600 s, or 900 s for philo7), or, for warpspec, running out of memory while generating its program. warpspec's per-model build was done beforehand and is not counted.

EWD840 has two rows:
- **Liveness only:** the model of the earlier runs.
- **Liveness and TDSpec:** adds the refinement property `TD!Spec`, which its cfg in tlaplus/Examples also checks.

One worker:

| Model | Distinct states | everystate | manyan | tla-ts | tlc-rs | tla-rs | tlx | warpspec |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Queue | 44,044 | 0.04 | 0.04 | 0.18 | 0.11 | 0.33 | 0.06 | 0.13 |
| GameOfLife | 65,536 | 0.91 | 3.69 | 0.97 | 22.54 | fails | 0.19 | 0.17 |
| Philosophers | 128,889 | 0.14 | 0.40 | 0.36 | 0.81 | 8.60 | 0.13 | 0.37 |
| Commit | 282,251 | 0.38 | 1.98 | 1.07 | 4.62 | 19.03 | 0.32 | 0.61 |
| MCbtree | 374,727 | 0.96 | fails | fails | fails | fails | 1.91 | fails |
| MCBakery | 655,200 | 1.58 | 3.59 | 2.12 | 8.03 | fails | 0.78 | 0.90 |
| MCLamportMutex | 724,274 | 4.45 | 6.59 | 2.90 | 14.82 | 178.0 | 2.82 | 1.21 |
| PaxosCommit | 1,321,761 | 16.31 | 35.19 | 19.59 | 133.9 | fails | 6.82 | 1.64 |
| EWD840, Liveness (N=7) | 172,286 | 1.16 | 2.75 | 2.70 | 11.65 | 25.57 | 0.92 | 0.42 |
| EWD840, Liveness and TDSpec | 172,286 | 21.66 | 12.03 | 5.77 | 55.61 | fails | 1.67 | 0.86 |
| Philosophers (Count=7) | 14,267,241 | 22.38 | 70.65 | 36.11 | 150.1 | fails | 23.15 | 5.20 |

Four workers (tla-rs has no worker option):

| Model | everystate | manyan | tla-ts | tlc-rs | tlx | warpspec |
|---|---:|---:|---:|---:|---:|---:|
| Queue | 0.03 | 0.03 | 0.19 | 0.05 | 0.05 | 0.24 |
| GameOfLife | 0.33 | 1.00 | 0.97 | 6.39 | 0.18 | 0.16 |
| Philosophers | 0.08 | 0.12 | 0.36 | 0.24 | 0.08 | 0.68 |
| Commit | 0.18 | 0.55 | 1.02 | 1.24 | 0.14 | 1.02 |
| MCbtree | 0.43 | fails | fails | fails | 0.83 | fails |
| MCBakery | 0.94 | 1.14 | 2.07 | 6.23 | 0.56 | 0.87 |
| MCLamportMutex | 1.60 | 1.83 | 2.78 | 3.97 | 0.82 | 1.61 |
| PaxosCommit | 5.42 | 9.06 | 19.41 | 34.30 | 1.88 | 1.85 |
| EWD840, Liveness (N=7) | 0.60 | 1.02 | 2.54 | 11.54 | 0.38 | 0.28 |
| EWD840, Liveness and TDSpec | 6.95 | 3.45 | 5.51 | 54.36 | 0.73 | 0.71 |
| Philosophers (Count=7) | 9.46 | 20.55 | 37.31 | 35.62 | 7.14 | 3.05 |

What it shows:
- **Against the other interpreters (manyan, tla-ts, tlc-rs, tla-rs):**
  - With one worker everystate is the fastest on every model except two. It is behind tla-ts on LamportMutex (4.45 s against 2.90 s). On EWD840 with TDSpec it is behind tla-ts and manyan (21.7 s against 5.8 s and 12.0 s). It is level with manyan on Queue.
  - With four workers it is the fastest on every model except EWD840 with TDSpec (6.95 s against manyan's 3.45 s). It is level with manyan on Queue.
- **The refinement property is the cause on EWD840.** TDSpec alone took everystate 0.4.12 21.5 s, against 1.2 s for Liveness. The step memo now keys the instance's action by what the instance substitutes, and is used where the states are kept for the instance's fairness. With that, Liveness and TDSpec together take 2.07 s with one worker and 1.84 s with four (medians of 5 interleaved runs).
- **tlx** is faster than everystate on most models. everystate is faster on MCbtree (0.96 s against 1.91 s) and Queue, and level on Philosophers (0.14 s against 0.13 s) and philo7 (22.4 s against 23.2 s).
- **warpspec** is faster by 2 to 10 times on GameOfLife, Bakery, LamportMutex, PaxosCommit, EWD840 and philo7, leaving out its build. It is slower on Queue, Philosophers and Commit, and does not run MCbtree.
- **Against everystate 0.4.11 (2026-12-12), one worker:**
  - PaxosCommit 21.8 → 16.3 s
  - philo7 29.2 → 22.4 s
  - GameOfLife 1.17 → 0.91 s
  - LamportMutex 5.44 → 4.45 s
  - Commit 0.62 → 0.38 s

  manyan and tla-ts were 10 to 25 % faster than on 2026-12-12 too, so part of this is a quieter machine.

## everystate 0.4.11 against manyan and tla-ts (2026-12-12)

The interpreters closest to everystate, run again model by model with everystate 0.4.11 (main at fce90c9, with the fix that finds the initial states again in one pass, for EWD840), on the models and with the commands of the next section. manyan and tla-ts are the same builds as there. Wall-clock seconds, best of 3; every run reported TLC's distinct count.

| Model | everystate 1 | manyan 1 | tla-ts 1 | everystate 4 | manyan 4 | tla-ts 4 |
|---|---:|---:|---:|---:|---:|---:|
| Queue | 0.07 | 0.07 | 0.32 | 0.07 | 0.07 | 0.27 |
| GameOfLife | 1.17 | 4.03 | 1.42 | 0.47 | 1.27 | 1.37 |
| Philosophers | 0.22 | 0.57 | 0.57 | 0.17 | 0.22 | 0.52 |
| Commit | 0.62 | 2.38 | 1.27 | 0.42 | 0.72 | 1.42 |
| MCbtree | 1.12 | fails | fails | 0.57 | fails | fails |
| MCBakery | 1.88 | 4.24 | 2.68 | 1.17 | 1.42 | 2.68 |
| MCLamportMutex | 5.44 | 7.70 | 3.78 | 1.88 | 2.28 | 3.53 |
| PaxosCommit | 21.84 | 41.97 | 22.67 | 7.60 | 10.85 | 24.39 |
| EWD840 with liveness (N=7) | 1.42 | 3.23 | 3.58 | 0.77 | 1.32 | 3.48 |
| Philosophers (Count=7) | 29.20 | 91.79 | 46.32 | 12.04 | 24.80 | 47.95 |

- With one worker everystate is the fastest of the three on every model but LamportMutex, where tla-ts is faster (3.78 s against 5.44 s). It is level with manyan on Queue and with tla-ts on PaxosCommit (within noise).
- With four workers it is the fastest of the three on every model, level with manyan on Queue.
- Against 2026-12-10 everystate is faster on GameOfLife (1.93 → 1.17 s), Bakery (3.38 → 1.88 s), LamportMutex (8.55 → 5.44 s), PaxosCommit (26.4 → 21.8 s) and philo7 (42.0 → 29.2 s) with one worker. tla-ts took within 12 % of its times then, and manyan was faster than then, so the gain is not a lighter machine.
- tlx and warpspec, which compile, were not run again; see the next section.

Raw runs: [bench/2026-12-12](bench/2026-12-12/README.md).

## Against the checkers of the FuzzTLA list (2026-12-10)

The checkers that tlaplus/model-checker-hardening ([issue 435](https://github.com/tlaplus/model-checker-hardening/issues/435)) runs FuzzTLA against, on 10 models from 44 thousand to 14 million distinct states, with everystate at main after [#176](https://github.com/mattzcarey/everystate/pull/176):

| Checker | Version | How it runs a model |
|---|---|---|
| [manyan](https://github.com/soasme/manyan) | 7d0b682 | interpreter |
| [tla-ts](https://github.com/aidenybai/tla-ts) | 0.0.17 (66e7f84), run by bun | interpreter |
| [tlc-rs](https://github.com/samuraisatoshi/tlc-rs) | 860448a | interpreter |
| [tla-rs](https://github.com/fabracht/tla-rs) | 9438572 | interpreter |
| [tlx](https://github.com/tlaplus-x/tlx) | 1140ecb, with `-tlc` | compiles the model to machine code as it runs |
| [warpspec](https://github.com/praveenperera/warpspec) | 6ba9097, `--cpu` | generates a Rust program per model and compiles it |
| Java TLC | 2026.11.06 | interpreter |

Notes on the runs:
- tlx needs `-tlc`. Its default mode reduces the state space, and gives other counts (Philosophers 39,597, Commit 836).
- warpspec's times leave out its build of the program for each model, which was cached beforehand. That build took:

  | Models | Build |
  |---|---:|
  | Commit, Philosophers | 2.3 s |
  | philo7 | 2.9 s |
  | LamportMutex | 6.3 s |
  | PaxosCommit | 6.8 s |
  | EWD840 | 11.1 s |
  | GameOfLife | 11.5 s |
  | Bakery | 94.5 s |
- [bboxy450-tlc](https://github.com/bboxy450/bboxy450-tlc) (8424120) is missing because it cannot read a .tla file. It is a library plus an example that runs its own corpus written in Rust.
- tla-rs has no worker option.
- The versions are those of 2026-12-09. warpspec's builds were cached from then and not measured again.

Method:
- Wall-clock seconds for the whole process, best of 3 runs; a single run where the first took over 60 s.
- A 4-core, 16 GB Linux machine that other jobs shared, with a load average of 0.4 to 3.8. Differences under about 15 % are noise.
- Every checker that finished a model reported TLC's distinct count. "fails" means the checker stopped with a parse or evaluation error, ran out of time (600 s, or 900 s for philo7), or, for warpspec, was killed at 12.9 GB while generating its program.

One worker:

| Model | Distinct states | everystate | manyan | tla-ts | tlc-rs | tla-rs | TLC | tlx | warpspec |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Queue | 44,044 | 0.07 | 0.07 | 0.32 | 0.17 | 0.52 | 0.92 | 0.12 | 0.17 |
| GameOfLife | 65,536 | 1.93 | 5.69 | 1.27 | 33.97 | fails | 13.12 | 0.32 | 0.21 |
| Philosophers | 128,889 | 0.27 | 0.62 | 0.57 | 1.27 | 12.26 | 2.23 | 0.21 | 0.42 |
| Commit | 282,251 | 0.67 | 2.73 | 1.37 | 6.75 | 27.04 | 7.35 | 0.47 | 0.72 |
| MCbtree | 374,727 | 1.77 | fails | fails | fails | fails | 36.57 | 2.32 | fails |
| MCBakery | 655,200 | 3.38 | 4.64 | 2.63 | 11.57 | fails | 10.86 | 1.07 | 1.07 |
| MCLamportMutex | 724,274 | 8.55 | 8.95 | 3.73 | 21.60 | 254.3 | 17.15 | 4.24 | 1.22 |
| PaxosCommit | 1,321,761 | 26.38 | 52.10 | 25.13 | 190.0 | fails | 153.9 | 9.05 | 1.92 |
| EWD840 with liveness (N=7) | 172,286 | 1.72 | 3.78 | 3.13 | 16.32 | 34.70 | 17.29 | 1.27 | 0.57 |
| Philosophers (Count=7) | 14,267,241 | 42.01 | 94.75 | 43.64 | 208.5 | fails | 205.5 | 35.93 | 5.74 |

Four workers:

| Model | everystate | manyan | tla-ts | tlc-rs | TLC | tlx | warpspec |
|---|---:|---:|---:|---:|---:|---:|---:|
| Queue | 0.07 | 0.03 | 0.32 | 0.12 | 0.92 | 0.07 | 0.27 |
| GameOfLife | 0.62 | 1.52 | 1.27 | 9.04 | 4.68 | 0.27 | 0.21 |
| Philosophers | 0.17 | 0.21 | 0.57 | 0.37 | 1.88 | 0.12 | 0.67 |
| Commit | 0.32 | 0.77 | 1.37 | 1.72 | 3.88 | 0.21 | 1.07 |
| MCbtree | 0.77 | fails | fails | fails | 12.51 | 1.02 | fails |
| MCBakery | 1.52 | 1.52 | 2.62 | 8.60 | 8.21 | 0.72 | 0.92 |
| MCLamportMutex | 3.23 | 2.47 | 3.88 | 5.58 | 8.65 | 1.17 | 1.77 |
| PaxosCommit | 12.11 | 13.50 | 25.47 | 46.94 | 43.81 | 2.27 | 2.12 |
| EWD840 with liveness (N=7) | 0.72 | 1.42 | 3.13 | 16.23 | 8.45 | 0.47 | 0.32 |
| Philosophers (Count=7) | 15.99 | 26.44 | 44.05 | 52.30 | 118.4 | 10.10 | 3.03 |

What it shows:
- **MCbtree:** everystate is the fastest, and only TLC and tlx also run it.
- **Against the other interpreters (manyan, tla-ts, tlc-rs, tla-rs, TLC):**
  - With one worker everystate is the fastest on Philosophers, Commit and EWD840. It is level with manyan on Queue and with tla-ts on philo7 (42.0 s against 43.6 s).
  - tla-ts is faster with one worker on GameOfLife (1.27 s against 1.93 s), Bakery (2.63 s against 3.38 s) and LamportMutex (3.73 s against 8.55 s); on PaxosCommit the two are within noise (25.1 s and 26.4 s).
  - With four workers everystate is the fastest on GameOfLife, Philosophers, Commit, EWD840 and philo7. It is level with manyan on Bakery (1.52 s each) and PaxosCommit (12.1 s against 13.5 s, within noise). manyan is faster on Queue (0.03 s against 0.07 s) and LamportMutex (2.47 s against 3.23 s).
- **tlx** is faster on every model except MCbtree and Queue, where it is slower, by 1.2 to 6 times with one worker (on philo7 by about 15 %, at the noise limit).
- **warpspec** is faster on GameOfLife, Bakery, LamportMutex, PaxosCommit, EWD840 and philo7, by 3 to 14 times with one worker, leaving out the build of its program for each model. It is slower on Queue and Philosophers, and level on Commit.

Against the run of 2026-12-09 (main after #161), everystate is 2.5 times faster on GameOfLife, 1.8 times on Bakery, 1.5 times on LamportMutex and 2 times on PaxosCommit with one worker, after #164 to #166 and #173 to #176. The load was lower in this run, and other checkers gained up to 1.5 times too, so part of this is the machine.

everystate interprets the model, by choice, so it needs no compiler and the same engine runs in the browser through WebAssembly. Work on the models where another interpreter is ahead is in progress. Raw runs and the exact commands are in [bench/2026-12-10](bench/2026-12-10/README.md); those of 2026-12-09 are in [bench/2026-12-09](bench/2026-12-09/README.md).

## Against tla-ts, tlc-rs and Java TLC (2026-11-29, everystate 0.4.2)

- [tla-ts](https://github.com/aidenybai/tla-ts) is a TLC-compatible model checker written in TypeScript:
  version 0.0.10 from npm, run by Node v22.
- [tlc-rs](https://github.com/polvi/tlc-rs) is a Rust port of TLC's safety checking, built to run in a
  Cloudflare Worker: commit 59a3142, `cargo build --release -p tlc-cli`. By its own description it has
  no liveness, symmetry, simulation or `INSTANCE ... WITH`, and it runs on one thread.
- Java TLC 2026.11.06, OpenJDK 21, `-XX:+UseParallelGC`.
- everystate 0.4.2, native binary, default settings.

The models: the three benchmark specifications of the tla-ts repository (Commit, Philosophers, Queue),
12 models of tlaplus/Examples, and the tlaplus/Examples models that the Examples manifests record at
5 s or less.

- "faster than" is the other engine's time divided by everystate's.
- tla-ts and TLC get the same library path (the TLAPS and CommunityModules sources); everystate has
  those modules built in; tlc-rs takes no library path. All run with the options the Examples CI uses
  where they accept them.
- "unsupported" is tlc-rs reporting that the model needs something it does not implement, or, in the
  four-worker table, that it has no worker option. State counts agree on every row an engine completes.
- tlc-rs keeps fingerprints and parent links only and rebuilds a counterexample by running the actions
  again, which is why its peak memory is the lowest in every row it completes.
- The 4-core machine is the limit for the worker comparison: tla-ts publishes its own multi-worker
  figures for 8 workers on an Apple M4 Pro, which this does not reproduce. Here its times with
  `-workers 4` are about the same as with one.
- In the corpus table a model counts when the engine gives the result kind recorded in the manifest
  and, for a successful check, the recorded number of distinct states. It was not investigated whether
  another configuration of tla-ts or tlc-rs would run the models they do not get right here.
- The machine was slower in this series than in the one of 2026-11-27 (every engine's times are up by a
  similar share), so compare within the tables, not with earlier ones.

### One worker (median of 3)

| model | distinct | everystate s | tla-ts s | TLC s | tlc-rs s | faster than tla-ts | faster than TLC | faster than tlc-rs | RSS MB everystate / tla-ts / TLC / tlc-rs | counts agree |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Commit | 282251 | 4.14 | 6.76 | 7.20 | 13.44 | 1.6x | 1.7x | 3.2x | 121 / 210 / 1040 / 40 | yes |
| Philosophers | 128889 | 0.83 | 2.12 | 2.33 | 3.64 | 2.5x | 2.8x | 4.4x | 51 / 152 / 371 / 14 | yes |
| Queue | 44044 | 0.08 | 0.55 | 0.94 | 0.27 | 6.6x | 11.3x | 3.2x | 23 / 126 / 171 / 13 | yes |
| TCommit | 34 | 0.01 | 0.25 | 0.62 | 0.00 | 34.3x | 84.4x | 0.3x | 13 / 100 / 107 / 13 | yes |
| ACP_SB_TLC | 54944 | 0.37 | 1.32 | 1.74 | 1.48 | 3.6x | 4.7x | 4.0x | 29 / 141 / 245 / 13 | yes |
| StaleShrinkV6Wait2x | 43348 | 0.35 | 1.10 | 1.98 | 1.86 | 3.2x | 5.7x | 5.3x | 29 / 139 / 270 / 14 | yes |
| Barriers | 29279 | 2.16 | 6.27 | 4.56 | unsupported | 2.9x | 2.1x | n/a | 23 / 180 / 1026 / - | yes |
| SimpleRegular | 277726 | 4.00 | 7.24 | 6.62 | unsupported | 1.8x | 1.7x | n/a | 163 / 222 / 1101 / - | yes |
| Paxos | 1207 | 0.95 | 6.47 | 2.25 | unsupported | 6.8x | 2.4x | n/a | 53 / 136 / 363 / - | yes |
| VoteProof | 6962 | 6.55 | 14.87 | 16.59 | unsupported | 2.3x | 2.5x | n/a | 18 / 170 / 1242 / - | yes |
| MCNanoMedium | 530587 | 17.41 | 25.51 | 25.62 | unsupported | 1.5x | 1.5x | n/a | 618 / 1148 / 1344 / - | yes |
| MCBakery | 655200 | 8.29 | 20.86 | 13.26 | unsupported | 2.5x | 1.6x | n/a | 215 / 676 / 1334 / - | yes |
| MCLamportMutex | 724274 | 13.78 | 27.80 | 17.31 | 41.26 | 2.0x | 1.3x | 3.0x | 533 / 338 / 1358 / 97 | yes |
| MCbtree | 374727 | 12.47 | 17.95 | 34.86 | unsupported | 1.4x | 2.8x | n/a | 194 / 226 / 1361 / - | yes |
| GameOfLife | 65536 | 11.28 | 17.47 | 13.10 | 128.26 | 1.5x | 1.2x | 11.4x | 38 / 164 / 1246 / 42 | yes |

### Four workers (median of 3)

| model | distinct | everystate s | tla-ts s | TLC s | tlc-rs s | faster than tla-ts | faster than TLC | faster than tlc-rs | RSS MB everystate / tla-ts / TLC / tlc-rs | counts agree |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Commit | 282251 | 1.78 | 6.55 | 4.66 | unsupported | 3.7x | 2.6x | n/a | 109 / 212 / 1037 / - | yes |
| SimpleRegular | 277726 | 1.98 | 6.31 | 4.79 | unsupported | 3.2x | 2.4x | n/a | 146 / 225 / 1105 / - | yes |
| VoteProof | 6962 | 1.83 | 12.88 | 5.63 | unsupported | 7.0x | 3.1x | n/a | 47 / 177 / 1236 / - | yes |
| MCNanoMedium | 530587 | 5.57 | 22.69 | 8.96 | unsupported | 4.1x | 1.6x | n/a | 420 / 1149 / 1330 / - | yes |
| MCBakery | 655200 | 4.76 | 13.81 | 9.63 | unsupported | 2.9x | 2.0x | n/a | 360 / 661 / 1338 / - | yes |
| MCLamportMutex | 724274 | 3.66 | 25.15 | 10.70 | unsupported | 6.9x | 2.9x | n/a | 222 / 356 / 1359 / - | yes |
| MCbtree | 374727 | 4.34 | 17.43 | 12.78 | unsupported | 4.0x | 2.9x | n/a | 376 / 231 / 1372 / - | yes |
| GameOfLife | 65536 | 2.52 | 18.08 | 4.66 | unsupported | 7.2x | 1.8x | n/a | 71 / 165 / 1252 / - | yes |

### tlaplus/Examples, 122 models recorded at up to 5 s (one run each, 1 worker)

| engine | result and distinct count as recorded | total s, all models | total s, models every engine gets right |
|---|---:|---:|---:|
| everystate | 122 of 122 | 46.8 | 13.1 |
| tla-ts | 116 of 122 | 180.1 | 37.4 |
| TLC | 122 of 122 | 203.3 | 47.7 |
| tlc-rs | 39 of 122 | 165.2 | 165.0 |

tla-ts differs on: FiniteMonotonic/MCCRDT (assumption failure); FiniteMonotonic/MCReplicatedLog (assumption failure); TLC/TestGraphs (error); YoYo/YoYoAllGraphs (error, 0 distinct); ewd998/EWD998ChanTrace (assumption failure); glowingRaccoon/product (error)

tlc-rs: 61 models end with its own "unsupported feature" status (liveness, SYMMETRY, `I!Op`, modules with proofs), 22 with another error; `bench/vs.jsonl` has each one.

## What the compiled evaluator and the step cache buy

everystate has three ways to compute the successors of a state (see [ARCHITECTURE.md](ARCHITECTURE.md)):
the tree-walking interpreter (`EVERYSTATE_EVAL=tree`), compiled plans (the default, here with
`EVERYSTATE_STEP_CACHE=off`), and compiled plans with the step cache (the default). Three sets of models:

- five actor-style models (replicas, a bag of messages, faults) and 11 smaller configurations of the
  same kind, with at least 5,000 states each. They are the TLA+ models that ship in the repository of
  [Feynman](https://github.com/leostera/feynman), a model checker written in TypeScript, and Feynman
  (commit 80e674b, run by Bun) was measured on them in the same hour: the five as a whole process, the
  11 in-process without start-up;
- the 12 tlaplus/Examples models of the first table above.

CPU seconds, one worker, median of 5 (2026-11-18, the step cache switched on for every action, 32 MB):

| model | distinct | tree-walker | compiled | compiled + step cache | Feynman |
|---|---:|---:|---:|---:|---:|
| OrSet, 1 fault | 129242 | 1.45 | 1.08 | 0.76 | 1.70 |
| OrSet, 4 faults | 524832 | 5.70 | 4.36 | 3.50 | 4.18 |
| ReadRepair, 6 faults | 383579 | 4.80 | 3.14 | 2.78 | 2.88 |
| LostUpdate, 6 faults | 420646 | 3.97 | 2.71 | 2.24 | 2.53 |
| LeaseLock, 5 faults | 122728 | 1.05 | 0.75 | 0.76 | 1.51 |
| **the five, total** | | 16.98 | 12.04 | 10.03 | 12.80 |
| **the 11 configurations, total** | | 3.30 | 2.23 | 1.97 | 1.88 |
| **the 12 Examples models, total** | | 71.32 | 66.98 | 68.81 | |

Since 0.4.1 the step cache is given to an action only while it measures faster during the run
(the policy is described in ARCHITECTURE.md). With that default, CPU seconds, median of 5 (2026-11-19):

| set | compiled, no step cache | default | ratio |
|---|---:|---:|---:|
| the five actor-style models | 10.81 | 9.00 | 0.83 |
| the 11 configurations | 2.09 | 1.92 | 0.92 |
| the 12 Examples models | 59.46 | 59.68 | 1.00 |

With one worker the step cache also lowers peak RSS on the actor-style models (OrSet with 4 faults:
386 MB to 320 MB) and leaves it within 4 MB elsewhere. With `-workers 4` there is one 32 MB table per
worker; measured peak RSS is between equal and 20 MB higher.

## The search on value ids (2026-11-26)

Values are hash-consed and the search works on their ids; design, validation and every number in
[`docs/rfds/RFD0001-search-on-value-ids.md`](docs/rfds/RFD0001-search-on-value-ids.md). Apple M4 Pro
(8 performance + 4 efficiency cores, 48 GB), whole processes, builds interleaved round by round;
raw runs in `bench/search/*.json` (`scripts/bench/bench-search.ts`), tables and charts generated from them
(`scripts/bench/plot-bench.ts`; `bench/search/README.md` has the commands). Each step is a commit of branch
`perf/interned-values`: 28fd7c5 (0.4.1), afa9e05 (interning), db119b1 (step cache and one-worker search
on ids), e1cf1ce (workers on ids, merge overlapping them, immediate integers).

**The five larger models** (CPU seconds on 1 worker, wall seconds on 8; median of 5)

| model | distinct | 1 worker 28fd7c5 | afa9e05 | db119b1 | e1cf1ce | ratio | 8 workers 28fd7c5 | e1cf1ce | ratio | RSS MB 1 worker before / after |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| OrSet-fixed-f1 | 129,242 | 0.486 | 0.503 | 0.197 | 0.200 | 2.43x | 0.182 | 0.080 | 2.28x | 82 / 24 |
| OrSet-fixed-f4 | 524,832 | 2.04 | 2.16 | 0.731 | 0.761 | 2.67x | 0.528 | 0.237 | 2.23x | 314 / 86 |
| ReadRepair-fixed-f6 | 383,579 | 1.69 | 1.93 | 0.873 | 0.861 | 1.97x | 0.386 | 0.201 | 1.92x | 204 / 59 |
| LostUpdate-fixed-f6 | 420,646 | 1.38 | 1.51 | 0.644 | 0.676 | 2.03x | 0.320 | 0.175 | 1.83x | 201 / 55 |
| LeaseLock-fixed-f5 | 122,728 | 0.408 | 0.453 | 0.197 | 0.205 | 1.99x | 0.141 | 0.064 | 2.20x | 68 / 25 |
| **total** | | 6.00 | 6.55 | 2.64 | 2.70 | 2.22x | 1.56 | 0.757 | 2.06x | |

![five larger models, 1 worker](bench/search/large5-w1.svg)
![five larger models, 8 workers](bench/search/large5-w8.svg)

**The 12 tlaplus/Examples models of the tables above** (wall seconds, median of 3; `bench/search/bench12.md` has CPU
and RSS): on 1 worker 45.28 s before, 45.25 s after (1.00x), every model within 3 % (SimpleRegular,
MCLamportMutex 0.97x; MCBakery 1.05x); on 8 workers 16.88 s before, 9.97 s after (1.69x).

![12 models, 1 worker](bench/search/bench12-w1.svg)
![12 models, 8 workers](bench/search/bench12-w8.svg)

**The 125 Feynman configurations** (`scripts/bench/feynman-bench.ts`, CPU ms, median of 5): 1,708 ms before,
1,184 ms after (1.44x), 0 disagreements (`bench/search/corpus125/`).

## The id-native engine core (2026-11-30)

A step-cache hit is integer work: an action's top runs on the state's ids, a successor's fingerprint
comes from the cache entry before the successor is built, and parallel levels are expanded on ids and
decided by the workers in a one-worker run's order. Design, validation and every number in
[`docs/rfds/RFD0002-id-native-engine.md`](docs/rfds/RFD0002-id-native-engine.md). Apple M1 Max (8
performance + 2 efficiency cores, 64 GB), idle; whole processes, builds interleaved round by round;
raw runs in `bench/search/rfd2-*.json`, full tables (wall, CPU and RSS of every build) and charts
generated from them (`bench/search/rfd2-*.md`, `.svg`). Builds: 68d7036 (0.4.3), 5fc002c (RFD0001
rebased onto it) and ef838d1 (RFD0002). The section above was measured on another machine, against 0.4.1.

**The five larger models** (CPU seconds on 1 worker, wall seconds on 8; median of 5; ratio = 0.4.3 /
RFD0002)

| model | distinct | 1 worker CPU s: 0.4.3 | RFD0001 | RFD0002 | ratio | 8 workers wall s: 0.4.3 | RFD0001 | RFD0002 | ratio | RSS MB 1 worker | RSS MB 8 workers |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| OrSet-fixed-f1 | 129,242 | 0.415 | 0.167 | 0.115 | 3.60x | 0.165 | 0.076 | 0.052 | 3.15x | 82 → 26 | 119 → 134 |
| OrSet-fixed-f4 | 524,832 | 1.76 | 0.625 | 0.422 | 4.17x | 0.483 | 0.233 | 0.140 | 3.45x | 314 → 78 | 314 → 211 |
| ReadRepair-fixed-f6 | 383,579 | 1.50 | 0.743 | 0.359 | 4.17x | 0.351 | 0.197 | 0.114 | 3.09x | 204 → 60 | 210 → 151 |
| LostUpdate-fixed-f6 | 420,646 | 1.24 | 0.567 | 0.343 | 3.61x | 0.295 | 0.175 | 0.102 | 2.90x | 201 → 57 | 161 → 147 |
| LeaseLock-fixed-f5 | 122,728 | 0.362 | 0.175 | 0.109 | 3.32x | 0.128 | 0.063 | 0.041 | 3.10x | 68 → 27 | 74 → 101 |
| **total** | | 5.27 | 2.28 | 1.35 | 3.91x | 1.42 | 0.744 | 0.449 | 3.17x | | |

![five larger models, 1 worker](bench/search/rfd2-large5-w1.svg)
![five larger models, 8 workers](bench/search/rfd2-large5-w8.svg)

**The 12 tlaplus/Examples models of the tables above** (wall seconds, median of 3)

| model | distinct | 1 worker wall s: 0.4.3 | RFD0001 | RFD0002 | ratio | 8 workers wall s: 0.4.3 | RFD0001 | RFD0002 | ratio | RSS MB 1 worker | RSS MB 8 workers |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| TCommit | 34 | 0.004 | 0.004 | 0.004 | 1.03x | 0.003 | 0.003 | 0.004 | 0.71x | 5 → 11 | 5 → 23 |
| ACP_SB_TLC | 54,944 | 0.165 | 0.153 | 0.159 | 1.04x | 0.094 | 0.058 | 0.042 | 2.25x | 22 → 16 | 44 → 92 |
| StaleShrinkV6Wait2x | 43,348 | 0.161 | 0.164 | 0.165 | 0.97x | 0.096 | 0.062 | 0.045 | 2.13x | 23 → 17 | 39 → 91 |
| Barriers | 29,279 | 1.10 | 1.11 | 1.11 | 0.99x | 0.305 | 0.273 | 0.268 | 1.14x | 15 → 23 | 45 → 112 |
| SimpleRegular | 277,726 | 2.10 | 2.18 | 1.55 | 1.36x | 0.659 | 0.514 | 0.339 | 1.94x | 156 → 60 | 140 → 200 |
| Paxos | 1,207 | 0.489 | 0.495 | 0.500 | 0.98x | 0.186 | 0.194 | 0.193 | 0.96x | 46 → 53 | 131 → 191 |
| VoteProof | 6,962 | 4.17 | 4.19 | 4.17 | 1.00x | 0.804 | 0.808 | 0.806 | 1.00x | 10 → 16 | 42 → 100 |
| MCNanoMedium | 530,587 | 9.64 | 9.76 | 9.74 | 0.99x | 1.76 | 1.52 | 1.53 | 1.15x | 609 → 632 | 444 → 448 |
| MCBakery | 655,200 | 5.15 | 4.81 | 4.44 | 1.16x | 2.34 | 2.29 | 2.25 | 1.04x | 211 → 197 | 374 → 443 |
| MCLamportMutex | 724,274 | 5.52 | 5.65 | 5.75 | 0.96x | 1.02 | 0.946 | 0.925 | 1.10x | 528 → 601 | 240 → 266 |
| MCbtree | 374,727 | 7.39 | 7.28 | 7.01 | 1.05x | 1.43 | 1.20 | 1.14 | 1.26x | 188 → 78 | 431 → 157 |
| GameOfLife | 65,536 | 7.10 | 7.20 | 7.20 | 0.99x | 7.10 | 1.01 | 1.00 | 7.08x | 32 → 41 | 32 → 198 |
| **total** | | 42.99 | 42.99 | 41.79 | 1.03x | 15.79 | 8.88 | 8.54 | 1.85x | | |

![12 models, 1 worker](bench/search/rfd2-bench12-w1.svg)
![12 models, 8 workers](bench/search/rfd2-bench12-w8.svg)

What it costs: models where the step cache does not pay are up to 4 % slower on one worker
(MCLamportMutex 5.52 → 5.75 s; StaleShrinkV6Wait2x, Paxos 2–3 %); with `-workers 8`, a model of under
about 25,000 states runs no faster than on one worker, with 4× its CPU and 70 MB more peak memory
(LeaseLock-fixed-f1: 0.018 s, 0.070 s CPU, 85 MB; eleven smaller Feynman configurations in
`bench/search/rfd2-large11.md`).

## Memory of a safety check (2026-12-01)

A state is not kept once it has been expanded (ARCHITECTURE.md, "Which states are kept"). Peak RSS and
wall time of 0.4.5 against the build with that change, one run each on a quiet machine:

| model | distinct | workers | 0.4.5: s | MB | now: s | MB |
|---|---:|---:|---:|---:|---:|---:|
| MCLamportMutex | 724,274 | 1 | 13.67 | 605 | 13.82 | 121 |
| MCLamportMutex | 724,274 | 4 | 4.21 | 246 | 4.11 | 140 |
| MCNanoMedium | 530,587 | 1 | 19.73 | 639 | 19.76 | 215 |
| MCNanoMedium | 530,587 | 4 | 6.11 | 327 | 6.32 | 271 |
| MCbtree | 374,727 | 1 | 15.67 | 76 | 13.55 | 49 |
| Detlefs (PlusCal test model) | 952,912 | 1 | 48.68 | 1004 | 46.20 | 142 |
| Detlefs (PlusCal test model) | 952,912 | 4 | 15.00 | 618 | 13.64 | 215 |
| Philosophers, 7 philosophers | 14,267,241 | 1 | 85.52 | 1087 | 78.82 | 732 |
| Philosophers, 7 philosophers | 14,267,241 | 4 | 33.15 | 1075 | 31.21 | 888 |
| MCBakery (every state is initial) | 655,200 | 1 | 8.54 | 87 | 8.81 | 92 |

The last row is the case that gains nothing: no state can be released before all are found, and the
fingerprint kept per state costs 5 MB.

## The state store (2026-12-01)

`-store sqlite:FILE` keeps the states in a SQLite database instead of memory (ARCHITECTURE.md, "The
state store"). One worker, medians of 3 runs, the same binary with and without the option:

| model | distinct | memory: wall s | peak RSS MB | sqlite: wall s | peak RSS MB | disk MB |
|---|---:|---:|---:|---:|---:|---:|
| MCLamportMutex | 724,274 | 13.63 | 119 | 14.57 | 63 | 98 |
| MCNanoMedium | 530,587 | 21.01 | 215 | 23.09 | 66 | 197 |
| MCbtree | 374,727 | 13.28 | 49 | 16.36 | 41 | 233 |
| SimpleRegular | 277,726 | 2.91 | 59 | 4.56 | 38 | 40 |

Since a safety check no longer keeps expanded states, what a store still takes out of memory is the
values that states share (the first two rows). Where the search on value ids already keeps those
small it saves little and costs more time, because with a store the search runs on values and
without the step cache: several times more on the actor-style models of the previous section.

## Action properties (2026-12-01)

An action property is evaluated once for each combination of the values it reads instead of on every
step, and the search stays on value ids (ARCHITECTURE.md, "The flat path"). Philosophers with six
meals each (1,356,113 distinct states, 6,623,413 steps), wall seconds, mean of two runs on a quiet
machine, 0.4.6 against the build with that change:

| property | workers | 0.4.6 | now |
|---|---:|---:|---:|
| none | 1 | 7.3 | 7.4 |
| `[][\A p \in DOMAIN meals : meals[p]' >= meals[p]]_vars` | 1 | 21.7 | 8.9 |
| none | 4 | 3.5 | 3.6 |
| `[][\A p \in DOMAIN meals : meals[p]' >= meals[p]]_vars` | 4 | 6.4 | 3.1 |

The property reads one variable in each state of a step: 3,645 combinations in 6.6 million steps.
A property the analysis cannot follow (ENABLED, the parameter of a LAMBDA or of a LET operator under
a prime) is evaluated on every step as before, and so is one that reads most of the state, whose
combinations do not repeat. What is left of the gain then is the search on ids: the same property
made opaque to the analysis took 29.6 s before and 26.0 s after with one worker, 7.2 s and 7.1 s
with four.

## Invariants that name one another; fields of wide records (2026-12-01)

An invariant that names one listed before it in the configuration (`Inv == TypeOK /\ IInv` after
`TypeOK`) does not evaluate that one a second time, and the invariants of initial states run as
compiled code (ARCHITECTURE.md, "Compiled plans"). Two of the 12 models have such invariants. CPU
seconds, one worker, median of 7 runs, the two builds in turn, on the machine below while it was busy:

| model | distinct | invariants | before | now | ratio |
|---|---:|---|---:|---:|---:|
| SimpleRegular | 277,726 | `PCorrect TypeOK Inv` | 2.75 | 2.19 | 0.80 |
| MCBakery (every state is initial) | 655,200 | `MutualExclusion TypeOK Inv` | 7.76 | 6.67 | 0.86 |
| the other ten, total | | | 66.26 | 66.38 | 1.00 |

MCBakery executes 51.0 billion instructions instead of 63.7 billion (valgrind). Each of the other ten
is within 2.4 % (Paxos 1.02, Barriers 0.98), which is noise; TCommit's 34 states take 5 to 7 ms.
Measured again on top of the invariant memo (one evaluation per combination of the values a conjunct
reads), which leaves out an invariant known to hold: SimpleRegular 2.14 -> 1.61 (0.75, median of 7),
MCBakery 5.97 -> 5.15 (0.86, median of 5).
Compiling the invariants of initial states without the first change measured within noise on
MCBakery, whose `TypeOK` is mostly evaluated by the tree-walker.

A compiled field read `r.f` looks first where `f` was in the record read at the same place before.
A model made for it: one record variable of which a guard and an invariant read every field by name,
65,536 states. CPU seconds, median of 7, and instructions executed with the step cache off:

| fields | before | now | ratio | instructions |
|---:|---:|---:|---:|---:|
| 4 | 0.159 | 0.158 | 0.99 | -1.7 % |
| 8 | 0.338 | 0.337 | 1.00 | -4.2 % |
| 16 | 1.149 | 1.078 | 0.94 | -10.0 % |
| 32 | 2.244 | 1.997 | 0.89 | -20.9 % |
| 64 | 5.743 | 3.944 | 0.69 | |

It matters for wide records only. In tlaplus/Examples 95 % of the record constructors and record sets
have at most 6 fields and the widest in a model has 13; on those models the instruction counts move
by 0.2 % or less (StaleShrinkV6Wait2x, Paxos, the two SDP_Verification models; ACP_SB_TLC -1.2 %).
A binary search over the names, which are sorted, was measured as the alternative and is slower than
the scan it replaces: 1 to 2 % more instructions for 2 to 8 fields, and in CPU time 1.11x at 8 fields,
1.22x at 16, 1.08x at 32 and equal at 64, although it executes fewer instructions from 32 fields on.

## Machine and versions

- Intel Xeon @ 2.10 GHz, 4 cores (1 thread per core), 15 GB RAM, Linux 6.18 (Firecracker VM), shared
  with other jobs.
- rustc 1.97.0, release profile with `lto = "fat"`, `codegen-units = 1`, `panic = "abort"`, mimalloc.
- OpenJDK 21.0.12 with `-XX:+UseParallelGC`, TLC 2026.11.06; Node v22; tla-ts 0.0.10 from npm.

## How to reproduce

```sh
scripts/fetch-refs.sh                    # Examples, tla-ts, the TLC jar, ... into $EVERYSTATE_REFS (default ./refs)
cargo build --release
node scripts/bench/bench-vs.mjs --runs 3 --out /tmp/vs.jsonl   # the three tables against tla-ts and TLC
```

`bench-vs.mjs` appends every run to `--out` and skips runs it finds there, so use a new file for a new
measurement (the default, `bench/vs.jsonl`, holds the runs behind the tables above). It prints the
tables as Markdown at the end.

For the evaluator comparison, build the binaries to compare and run them in turn:

```sh
python3 scripts/bench/bench-steps.py --out /tmp/steps.json --sets bench12 target/release/everystate [OTHER_BINARY ...]
```

`bench-steps.py` measures binaries, not settings: to compare settings, pass small wrapper scripts that
set `EVERYSTATE_EVAL=tree` or `EVERYSTATE_STEP_CACHE=off` and exec the binary. The sets `large5` and
`large11` and the Feynman column need a local clone of Feynman, which has no licence and is therefore
neither fetched by `fetch-refs.sh` nor copied here: `bun scripts/bench/feynman-bench.ts --large --out DIR`
(with `FEYNMAN=<clone>`) writes the TLA+ configurations to `DIR/cfg` and times both checkers, and
`FEYNMAN_CFG=DIR/cfg` points `bench-steps.py` at them.
