# everystate

A lightning-fast TLA+ model checker. It reads `.tla` specs and TLC `.cfg` files, checks every
reachable state, and reports results in TLC's format. No Java needed.

Find race conditions, deadlocks and lost updates in your design before they reach your code.

```text
> use everystate's formal verification skill to find race conditions in my amazing software

⏺ Write(Store.tla)
  // ... models load() and save() from store.ts

⏺ Bash(npx everystate Store.tla)

  Error: Invariant NoLostUpdates is violated.
  State 2: <Load("a")>   a read 0
  State 3: <Load("b")>   b read 0
  State 4: <Save("a")>   memory = 1
  State 5: <Save("b")>   memory = 1

⏺ Found a race. Two overlapping requests both load before either saves,
  so one update is lost. Fix: make load-and-save atomic.
```

(Condensed. The spec is [`examples/Store.tla`](examples/Store.tla); the skill is
[`skills/formal-verification`](skills/formal-verification/SKILL.md).)

- Safety and liveness checking, fairness, symmetry, `VIEW`, `ALIAS`.
- TLC-compatible text output, exit codes, `-tool` framing and `-dump`.
- Random simulation (`-simulate`) for models too large to enumerate, with seeded, reproducible runs, and
  TLC's generator (`-generate`) for statistics over random behaviours.
- Trace conformance (`everystate conform`): check a log of the real system against the spec.
- Parallel search (`-workers N`) with results identical to one worker.
- States in memory, or in a SQLite database (`-store sqlite:FILE`; from JavaScript, a Durable Object's storage).
- A PlusCal translator (`everystate pcal`) with the Java translator's output, byte for byte.
- The standard and community modules are built in, with the operators TLC implements in Java (Json, CSV,
  IOUtils, CBOR, SVG, GraphViz and the rest; CONFORMANCE.md lists the one exception).
- One native binary, or WebAssembly for Node, Bun and workers.

## Install

```sh
npm install -g everystate     # prebuilt binary for Linux, macOS and Windows
brew install mattzcarey/tap/everystate
cargo install --locked everystate      # or build from source
```

## Example

`examples/Counter.tla`:

```tla
---- MODULE Counter ----
EXTENDS Naturals
VARIABLE n

Init == n = 0
Next == n < 5 /\ n' = n + 1
Spec == Init /\ [][Next]_n

TypeOK   == n \in 0..5
NeverFour == n /= 4
====
```

`examples/Counter.cfg`:

```
SPECIFICATION Spec
INVARIANT TypeOK
INVARIANT NeverFour
CHECK_DEADLOCK FALSE
```

```sh
everystate examples/Counter.tla
```

```
Error: Invariant NeverFour is violated.
Error: The behavior up to this point is:
State 1: <Initial predicate>
n = 0

State 2: <Next line 6, col 9 to line 6, col 27 of module Counter>
n = 1
...
State 5: <Next line 6, col 9 to line 6, col 27 of module Counter>
n = 4

5 states generated, 5 distinct states found, 0 states left on queue.
```

Exit status is 12, as with TLC.

### For scripts and agents

```sh
everystate -json examples/Counter.tla
```

```json
{"status":"invariant","name":"NeverFour","generated":5,"distinct":5,"queue":0,"depth":5,
 "trace":[{"action":null,"state":{"n":"0"}},{"action":"Next","state":{"n":"1"}}, ...]}
```

### A suite of checks

`everystate test` runs many checks and reports, for each, whether it ended as expected:

```sh
everystate test specs/ 'models/**/*.tla' -- -deadlock
everystate test suite.json --junit report.xml
```

A `.tla` file is checked with `SPEC.cfg` and every `SPEC.*.cfg` next to it; a directory, with every
module in it that has such a config. A manifest lists the checks with what each should end in:

```json
[{"spec": "Charge.tla", "expect": "safety"},
 {"spec": "Counter.tla", "cfg": "Counter.small.cfg", "args": ["-deadlock"], "timeout": 60}]
```

(`expect`: `ok` by default, `deadlock`, `safety`, `liveness`, `assume`, `parse-error` or `exit:N`.)
Each check is its own `everystate` process with the usual command line, so its output (kept in a log
file) is what that command prints, and a crash ends only that check. The longest checks start first
when a history of earlier runs is there (`--history`, in the user's cache directory by default), as
many at once as there are cores (`-j N`), while the memory they are expected to use fits in 3/4 of
the cgroup's limit or of the available memory (`--mem 2G`); `--timeout SECS` stops a check. It never
adds `-workers`. Output is one JSON line per check and a summary line (lines for people on a
terminal, `--format human`):

```json
{"type":"check","n":1,"spec":"Charge.tla","cfg":"Charge.cfg","args":[],"expected":"safety","got":"safety","exit":12,"pass":true,
 "wall_ms":5.1,"peak_rss_kb":20348,"distinct":10,"summary":"Error: Invariant ChargedAtMostOnce is violated.","log":"/tmp/everystate-test-.../001-Charge.log"}
{"type":"summary","checks":2,"passed":2,"failed":0,"errors":0,"not_run":0,"interrupted":false,"wall_ms":9.8,"jobs":4,"mem_budget_kb":11872470,"exit":0,"logs":"/tmp/everystate-test-..."}
```

Exit status: 0 every check ended as expected, 1 one did not, 2 the suite could not be run, 3 interrupted.
A lone `everystate test` is still the spec `test.tla`. From JavaScript, `checkSuite(checks, options)`
runs the same with the package's native binary, or else each check in a fresh instance of the
WebAssembly module (compiled once), in worker threads.

### From JavaScript (WebAssembly)

The npm package also exports the engine compiled to WebAssembly:

```ts
import { check } from 'everystate';

const { result } = check({
  root: 'Counter',
  modules: { Counter: tlaSource },
  config: 'SPECIFICATION Spec\nINVARIANT NeverFour\nCHECK_DEADLOCK FALSE',
});
result.status;   // 'invariant'
result.name;     // 'NeverFour'
result.exit;     // 12: the exit status of the command for this result
```

`checkAsync` runs the same check in a worker with a large stack, for deeply recursive specs.
The WebAssembly build is about 2x slower than native and cannot use the file-based community
operators.

Every call runs in a new instance of the module, so a process that lives long can call `check` and
`checkAsync` as often as it likes: nothing of a call stays in memory once the JavaScript engine has
collected its instance, and the result does not depend on the calls before it. 2,000 checks of a
29-state specification in one process stay under 105 MB of resident memory in Node 22 (around 85 MB
most of the time) and 71 MB in Bun (not measured in a Worker); the new instance costs about 10 ms
per call in Node and 2 ms in Bun. The
Rust crate is the command: its library exports only what the binary calls (`run_cli`,
`run_java_shim` and three helpers), and it is made for one check per process: a check does not free what it
parsed, and the next check in the same process would inherit its string table, whose order decides
what `CHOOSE` picks (ARCHITECTURE.md, "One check per process").

## Multiple workers

`-workers N` (or `-workers auto`, one per core) searches on N threads in the native binary. State
counts, depth, verdict and the counterexample are the same as with one worker. An initial predicate
that takes long to enumerate is shared out among the workers too, with the same states in the same
order. Operators whose effect depends on exploration order (`Print`, `TLCSet`/`TLCGet` registers,
`RandomElement`, IOUtils, ...) are evaluated by the sequential search; if they occur repeatedly the
run continues with one worker, and says so if it happens in a level of at least 512 states (so that
the output does not depend on timing). A specification that reads `TLCExt!Trace` is searched by one worker
throughout: the behaviour that leads to a state is the order of the search. Liveness checking,
simulation and `conform` run on one thread, and the WebAssembly build is single-threaded.

## Limiting memory

A check keeps what it has found in memory and has no limit of its own, so a model with an unbounded state
space grows until something stops it: bound the run with `-Xmx`.

```sh
everystate -Xmx4g -workers auto Spec.tla
everystate java -Xmx4g -cp tla2tools.jar tlc2.TLC Spec.tla
```

A run that needs more ends with TLC's "Java ran out of memory", a line with `OutOfMemoryError` that names
the limit, and exit status 255 (with `-json`: status `error` and that text as `message`). The limit is on
the whole process and can be passed by some megabytes before the run ends. TLC moves states to disk and
everystate does not, so **a size that is enough for TLC can be too small here**. Native binary only.

## Keeping the states in SQLite

A safety check already keeps little per state in memory (see [Speed](#speed)). What still stays there
is the values that states share and, with `-dump`, a specification that prints or sets TLC registers,
or temporal properties that need the states (see [Speed](#speed)), every state. A state store keeps the states in a SQLite database instead;
verdict, counts, depth and counterexample are the same.

```sh
cargo build --release --features sqlite      # the SQLite store is an optional cargo feature
everystate -store sqlite:states.db Spec.tla
```

- What stays in memory is 25 to 50 bytes per state (the fingerprints and a few numbers), not the states.
  On MCLamportMutex (724,274 states) peak memory goes from 119 MB to 63 MB for 7 % more time,
  with 98 MB on disk.
- It pays where states are large and mostly different. Where the default search already keeps a state
  in a few bytes (models whose states share most of their values, such as actors exchanging
  messages), a store saves little and the check runs several times slower, because with a store
  the search cannot use value ids or the step cache.
- One worker (`-workers` is noted and not used). Temporal properties and `-dump` work, with the state
  graph still in memory. `-simulate` and `conform` keep no states and use no store.
- The database is the working storage of one run, in one table (`everystate_chunks`) that a check
  empties when it starts: give it a file of its own. Nothing else can read it, a check cannot be continued
  from it, and the fingerprint set is in memory, so the number of states is still bounded by memory
  (about 15 to 20 million per GB).
- The prebuilt binaries of the npm package and the Homebrew formula are built without the feature.

From JavaScript, pass the storage as `store`: anything with a synchronous `exec(query, ...bindings)`
that returns the rows of the result. A Durable Object's SQLite storage is one, so a check in a
Cloudflare Worker can keep its states there instead of in the isolate's 128 MB:

```ts
import { DurableObject } from 'cloudflare:workers';
import { check, init } from 'everystate';
import wasm from 'everystate/everystate.wasm';   // in a Worker this import is a compiled WebAssembly.Module

export class Checker extends DurableObject {
  async fetch(request: Request) {
    const { root, modules, config } = await request.json();
    await init(wasm);
    const { result } = check({ root, modules, config, store: this.ctx.storage.sql });
    return Response.json(result);
  }
}
```

This example has not been run on Cloudflare. What is tested is the same three statements against Node's
built-in `node:sqlite` behind the same `exec` interface (`test/store.test.ts`). The check is one
synchronous call, so it has to fit in the CPU time of one request. A row holds about 64 kB of states
(more by the state that crossed that mark and 4 bytes per state), so one state must fit in a row of the
storage.

## Simulation

When a model is too large to enumerate, `everystate -simulate num=10000 Spec.tla` generates random
behaviours of up to `-depth` steps (default 100) and checks invariants, action properties, deadlock
and temporal properties on each, printing TLC's simulation output. A pass means only that no
generated behaviour violates a property. Without `num=` it runs until it finds an error, as TLC
does; with `-json` it stops after 1000 behaviours. Every run prints its seed; pass it back with
`-seed` to repeat the run exactly. From JavaScript:
`check({ root, modules, config, simulate: { traces: 10000, seed: 1 } })`.

`-generate` takes the same options and prints the same output, but makes each step differently, as
TLC's generator does: instead of computing every successor of the chosen action it makes one, choosing
at random at each `\/`, `\E` and `x' \in S` of the action, and goes on to another choice only when a
successor is outside the constraints. Only the states it makes are checked, so it is the mode for
collecting statistics over many behaviours (`TLCGet("config").mode` is `"generate"`, which such
specifications assume), not a substitute for `-simulate`. The choices have the distribution TLC gives
them, down to its quirks: an infix `a \/ b \/ c` is `(a \/ b) \/ c`, so `c` is taken half of the time
(write the disjuncts as a list for a third each), and a `CASE` that assigns variables is the error it is
in TLC.

Two differences from TLC: a deadlock is reported only for a state with no successor (TLC's
simulator also reports one when a `CONSTRAINT` excludes every successor), and a state predicate
given as `PROPERTY` is checked on the initial states (TLC's simulator skips it). Random choices
differ from Java TLC's, so the same seed gives a different run there.

## A diagram of one variable

When one variable holds what a person would draw (a lifecycle: `"Draft"`, `"Active"`, `"Retired"`),
`everystate -dump projected:lifecycle FILE Spec.tla` writes the state graph merged on its values to
`FILE.json` (`.json` is added unless FILE ends with it):

```json
{
  "variable": "lifecycle",
  "initial": ["\"Draft\""],
  "edges": [
    {"from": "\"Active\"", "to": "\"Retired\"", "actions": ["Retire"]},
    {"from": "\"Draft\"", "to": "\"Active\"", "actions": ["Activate"]}
  ]
}
```

Values are TLA+ text as TLC prints them in a trace (a string keeps its quotes). An edge is a step that
changes the variable, with the actions that take it (by name, without arguments); a step that leaves it
unchanged is no edge. When the variable holds a tuple (or a sequence, or a function over `1..n`) of the
same length in every state found, each slot merges on its own, into one graph: a step that changes slot
`i` from `a` to `b` is the edge `a -> b`, for every slot it changes, and `initial` lists the slots of the
initial states. Otherwise, as when some states hold a tuple and others do not, or tuples of different
lengths, each value is taken whole. Everything is sorted by its text, so the file is the same with any
number of workers. Under a VIEW or SYMMETRY a step leads to the state the search kept for it, as in
`-dump dot`. An unknown variable is an error (exit status 1).

The search records the state graph for it as it does for `-dump dot`, but the file is written in a
fraction of the time: on a model of 1.33 million states and 13.7 million steps the check takes 3.2 s,
with `-dump projected:lifecycle` 7.6 s (the merge itself 0.3 s), where `-dump dot,actionlabels` has to
write a 1.5 GB file. From JavaScript, `check({ root, modules, config, graph: 'lifecycle' })` returns
the same object as `graph` beside `result`.

## PlusCal

`everystate pcal` translates the PlusCal algorithm in a module with the output of the Java
translator (`pcal.trans` 1.12): the same TLA+, layout and checksums, the same `.old` backup and
`.cfg` handling, the same options (`-wf`, `-sf`, `-wfNext`, `-nof`, `-termination`, `-label`,
`-labelRoot`, `-lineWidth`, ... and the `PlusCal options (...)` line), in p-syntax and c-syntax.

```tla
---- MODULE Transfer ----
EXTENDS Naturals, TLC

(* --algorithm transfer
variables alice = 10, bob = 10, money \in 1..20;
begin
  Withdraw: alice := alice - money;
  Deposit:  bob := bob + money;
  Check:    assert alice >= 0;
end algorithm *)
====
```

```sh
everystate pcal Transfer.tla     # writes the translation into Transfer.tla, and Transfer.cfg
everystate Transfer.tla          # "Failure of assertion at line 9, column 13."
```

When a module is model-checked and its algorithm or translation no longer matches the checksums
in the `\* BEGIN TRANSLATION` line, everystate prints TLC's warning; `everystate pcal --check
File.tla` reports the same without checking a model. From JavaScript,
`translatePlusCal(source, options)` translates the text of a module. `-spec` and `-myspec` are not
supported. `npm run conformance:pcal` compares the translator with the Java one.

## Check the code against the model

A pass verifies the model. To check that the running code behaves like it, log what the code does
and ask whether that run is a behaviour of the spec:

```sh
everystate conform -trace run.jsonl Charge.tla
```

```
{"state": {"sent": 0, "charges": 0}}
{"action": "Send", "state": {"sent": 1}}
{"action": "Handle", "state": {"charges": 2}}
```

Each line is a step: optionally the action, and whichever variables the code knows. The report
names the first line the spec does not allow, what it expected, and which steps were possible
there. Exit status 0 conforms, 20 does not (21 bad trace, 22 limit reached). `-hidden N` allows
unlogged steps, `-stutter` snapshots, `-behavior` prints a full matching behaviour, `-json`
structured output. From JavaScript: `conform({ root, modules, config, trace })`. Details are in
the [skill](skills/formal-verification/SKILL.md).

A run the spec allows is also held to what the configuration checks on states and steps: its
`INVARIANT`s on every state matched to a line (exit status 12), and of its `PROPERTY` entries the
action properties `[][A]_v` on every step, unlogged ones included, and the predicates on the
initial state (exit status 13). A trace that leaves variables or steps out can match several
behaviours of the spec. A violation is then reported only when the trace leaves no doubt: every
behaviour that matches the trace up to some line has one, be it of an invariant or of a property
(a later line can settle what an earlier one left open). When only some do, the run conforms and
a note says which check could not be decided. Temporal formulas (liveness, fairness) are not checked, because a recorded run is
finite; a pass names them in a note.

## Agent skill

[`skills/formal-verification`](skills/formal-verification/SKILL.md) teaches a coding agent to
model-check a design with everystate: choose the promise, model the steps, run the check, see it
fail, report the counterexample in the code's words. It comes with a worked example
(`example/Charge.tla`). Copy the folder into your agent's skills directory, for example
`.claude/skills/`.

## Options

```
everystate [options] SPEC[.tla]
  -config FILE     configuration file (default: SPEC.cfg)
  -deadlock        do not check for deadlock
  -continue        report every violation and go on (exit status 0, as in TLC: see below)
  -json            one JSON result object
  -tool            TLC's machine-readable message framing
  -dump dot,actionlabels FILE   write the state graph
  -dump projected:VAR FILE   write the state graph merged on the values of variable VAR (JSON)
  -workers N|auto  search with N threads
  -XmxSIZE         stop when the check needs more memory than SIZE (-Xmx512m, -Xmx4g)
  -coverage N      print TLC's coverage statistics of the actions at the end of the check
  -store sqlite:FILE   keep the states in a SQLite database (a build with --features sqlite)
  -DTLA-Library=DIR[:DIR...]   more directories to look for modules in, after the spec's own
```

TLC's other options are accepted. Those that would change what is checked or reported and are not
implemented (`-difftrace`, `-dfid`, `-recover`, `-maxSetSize`, `-dumpTrace`, ...) give a
line `Warning: the option -difftrace is not supported by everystate: ...` before anything else, and
with `-json` the same text in an array `warnings` of the result.

Exit status: 0 success, 10 assumption, 11 deadlock, 12 safety, 13 liveness, 150 parse error,
151 config error. An expression that cannot be evaluated gives TLC's status for it: 75 in most places,
255 or 14 (`Assert`) where TLC gives those. A predicate of a temporal property that cannot be
evaluated in a state the search has reached stops the check where it stops TLC's search, before a
deadlock or a violation found later, also when checking the property would not need that value (a
condition of fairness only where the check asks for it). As in TLC, an invariant or property that is
constant is decided before the search: TRUE is not checked, anything else is a config error (151),
and a property that holds of every behaviour is refused with 77.

`-continue` prints every violation of an invariant or an action property with its behaviour and
searches on, through the violating states too, so `-dump` writes the whole graph. A deadlock, any other
violated property and an evaluation error still end the run. **A run that gets to its end says "No error
has been found" and exits with 0 whatever it printed before, as TLC does.** To fail on a violation use
`-json` or `everystate test`: their result is the first violation, as without the option, with the
final counts (or only the error, if one ends the run). With `-workers N` the search stays parallel
and prints the same, but the violations of a level only when that level is done: a run that is killed
or runs out of memory before then does not show them. An ALIAS with `TLCGet`, `Trace` or an effect
sends it back to one worker. `-simulate` goes on with the next behaviour, also after a deadlock.

`-coverage N` (TLC: a report every N minutes and at the end) prints TLC's report once, at the end,
where TLC prints its last one: a line for the initial predicate and one for each action,
`<Name line 5, col 1 to line 5, col 4 of module M>: distinct:generated`, the new states the action
found and the states it generated, with TLC's message codes under `-tool`. With `-json` the result
has a `coverage` array of `{"label", "distinct", "generated"}` (and `"init": true` for an initial
predicate). The figures are TLC's with any number of workers, also after a violation, where TLC
counts the states it generates again to print the behaviour. TLC's other lines are not printed: those
for variables, invariants, properties and constraints, and the cost of each subexpression (the
indented lines, which TLC prints whenever it prints the report); nor is there a report with
`-simulate`. CONFORMANCE.md has the details. A check without `-coverage` does not count anything.

Environment: actions, invariants and state constraints are compiled before the search, and a cache
of local steps reuses work between states that agree on what a step reads (a table that grows up to
32 MB per worker, `EVERYSTATE_STEP_CACHE_MB`; used only where it measures faster during the run, and not
where measuring it would keep more than that of large states in memory). Results are the same
either way. `EVERYSTATE_STEP_CACHE=off` turns the cache off; `EVERYSTATE_EVAL=tree` uses the
tree-walking interpreter alone.

## How it is checked

Real TLC is the reference (details in [CONFORMANCE.md](CONFORMANCE.md)).

**Which TLC.** everystate follows TLC's development build of 6 November 2026
([tlaplus/tlaplus@d8fb231](https://github.com/tlaplus/tlaplus/commit/d8fb231)): the gates run side by
side with that `tla2tools.jar`. It is newer than the latest release, TLC 2.19 (tla2tools 1.7.4), and
where the two differ everystate does what the newer one does. The difference you are most likely to
meet: `SUBSET`, `UNION` and `DOMAIN` now have the precedence the language definition gives them (8, 8
and 9; through 2.19 they bound as tightly as 10 to 13). So `UNION S \cup T`, which 2.19 reads as
`(UNION S) \cup T`, is a precedence conflict in current TLC and here: write the parentheses, which
every version accepts. (The first line of output reads "TLC2 Version 2.19": that names the latest
release, not the build followed.)

Checked against it:

- [tlaplus/Examples](https://github.com/tlaplus/Examples), models up to 5 s: 122 of 122 match on
  result and exact state counts.
- TLC's own `test-model` suite, run side by side with `tla2tools.jar`: 392 of 414 match.
- pstack `statechart` corpus: 33 of 33 outputs byte-identical.
- [FuzzTLA](https://github.com/tlaplus/model-checker-hardening): in a campaign of 3000 random modules, run with both checkers, everystate agrees with TLC on all 2996 that FuzzTLA compares. FuzzTLA leaves out the 4 where TLC crashes: both checkers crash on 2, and on the other 2 TLC reports an extra error and exits 255 where everystate exits 12 (a known difference). See CONFORMANCE.md.

## Speed

Wall-clock seconds for the whole process, 1 worker, best of 3, on a 4-core Linux machine, all run together on 2026-12-14 with everystate 0.4.12. The TLC column is from 2026-12-10 (Java TLC was not run again). Every checker that finishes a model reports TLC's distinct count; "fails" means it does not run the model.

| Model | Distinct states | everystate | manyan | tla-ts | tlc-rs | tla-rs | TLC | tlx | warpspec |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Queue | 44,044 | 0.04 | 0.04 | 0.18 | 0.11 | 0.33 | 0.92 | 0.06 | 0.13 |
| GameOfLife | 65,536 | 0.91 | 3.69 | 0.97 | 22.54 | fails | 13.12 | 0.19 | 0.17 |
| Philosophers | 128,889 | 0.14 | 0.40 | 0.36 | 0.81 | 8.60 | 2.23 | 0.13 | 0.37 |
| Commit | 282,251 | 0.38 | 1.98 | 1.07 | 4.62 | 19.03 | 7.35 | 0.32 | 0.61 |
| MCbtree | 374,727 | 0.96 | fails | fails | fails | fails | 36.57 | 1.91 | fails |
| MCBakery | 655,200 | 1.58 | 3.59 | 2.12 | 8.03 | fails | 10.86 | 0.78 | 0.90 |
| MCLamportMutex | 724,274 | 4.45 | 6.59 | 2.90 | 14.82 | 178.0 | 17.15 | 2.82 | 1.21 |
| PaxosCommit | 1,321,761 | 16.31 | 35.19 | 19.59 | 133.9 | fails | 153.9 | 6.82 | 1.64 |
| EWD840 with liveness | 172,286 | 1.16 | 2.75 | 2.70 | 11.65 | 25.57 | 17.29 | 0.92 | 0.42 |
| EWD840 with liveness and refinement | 172,286 | 21.66 | 12.03 | 5.77 | 55.61 | fails | | 1.67 | 0.86 |
| Philosophers, 14M states | 14,267,241 | 22.38 | 70.65 | 36.11 | 150.1 | fails | 205.5 | 23.15 | 5.20 |

How the checkers differ:
- everystate, [manyan](https://github.com/soasme/manyan), [tla-ts](https://github.com/aidenybai/tla-ts), [tlc-rs](https://github.com/samuraisatoshi/tlc-rs), [tla-rs](https://github.com/fabracht/tla-rs) and TLC interpret the model.
- [tlx](https://github.com/tlaplus-x/tlx) compiles it to machine code as it runs.
- [warpspec](https://github.com/praveenperera/warpspec) generates and compiles a Rust program per model. Its times leave out that build, which took 2 to 64 s per model.

Results:
- everystate is the fastest checker on MCbtree.
- Among the interpreters it is the fastest on every model except two. It is level with manyan on Queue.
- tla-ts is faster on LamportMutex (2.90 s against 4.45 s). We are working on it.
- On EWD840 with its refinement property (`TD!Spec`), tla-ts and manyan were faster than 0.4.12 (5.8 s and 12.0 s against 21.7 s). The next release checks it in 2.1 s (1.8 s with four workers; medians of 5 runs).
- With four workers everystate is the fastest interpreter on every model except EWD840 with the refinement property, and is level with manyan on Queue.
- The two compiling checkers are faster on most models. everystate is faster than tlx on MCbtree and Queue, and level with it on Philosophers and the 14M-state Philosophers.

everystate stays an interpreter so that it needs no compiler and runs in the browser through WebAssembly. Four-worker results, versions and the method are in [BENCHMARK.md](BENCHMARK.md).

Memory: a safety check does not keep a state once it has been expanded, so beyond the values that
states share it holds 25 to 45 bytes per distinct state (the fingerprint twice, the parent and the
action): a 14-million-state model peaks at 444 MB, or 664 MB with four workers. With one worker a value
that no state left to expand is made of keeps only the ids of its parts (PaxosCommit, 1.3 million
states: 292 MB). A counterexample's states are found again by taking its steps. With temporal
properties the graph is in memory (five bytes a step where the specification has at most 255
actions) and, like TLC, the truth values of the properties' predicates, which the search evaluates in
every state it expands; the states are then not kept either. That holds when the fairness conditions
are `WF_v` or `SF_v` of actions of the next-state relation with `v` a tuple of variables, the
properties are built from state predicates and are not of the form `P => F` (a condition on the
initial state), and the model has no CONSTRAINT beside fairness: the steps of the search then say
where each action is enabled and taken. Otherwise, and with `-dump` or a predicate that prints or
sets a register, the states are all in memory too, in a compact form: a state is four bytes per variable, with every
distinct value of a variable kept once. The check of the properties decides whether a branch of them is
violated without building the product of the graph and the properties' automaton (it needs about five
bytes per pair of a state and a node of the automaton); it builds that product, which is several times
the graph, only for a branch that is violated, to print the counterexample. Two
models whose states are not kept: one of 482,756 states with large states (vector clocks, a set of
messages, a history per node) and two properties peaks at 193 MB with one worker and 227 MB with
four (160 MB and 236 MB when its states were kept in the compact form: states that share most of
their values cost less that way than the states the search has still to expand do as values); one of
1,267,765 small states, 6.5 million steps and six branches at 206 MB and 307 MB (578 MB and 644 MB
when the product was built for every branch). With `-lncheck off` the search evaluates no predicate and keeps the states. The states of a
specification that reads `TLCExt!Trace` are kept in memory as well.

## Not supported

A fingerprint set outside memory and continuing an interrupted check (the states themselves can be kept
in SQLite, see above; the fingerprints, 24 to 48 bytes per state, cannot yet), Java module overrides, `TLCExt!Trace` in
simulation (it is an error there; model checking has it), and TLAPS proof checking (proofs
are parsed and skipped). Labels and subexpression selectors (`Op!lab(x)`, `Op!2`, `Op!<<`, `Op!@`, `Op!(x)`) work
except in a few rare forms, which are reported as errors: a selector applied to an operator defined in a LET or
in a standard module, the left operand of `a /\ b /\ c` written without parentheses, the argument tuple of
`f[a, b]`, and the body of a recursive function definition (`docs/TLC_NOTES.md`, section 12).

## Development

```sh
npm run build      # native binary and wasm/everystate.wasm
npm test           # WASM API, pretty-printer and community-module tests
```

How the code is organised, the rules that keep it sound and how to debug it: [ARCHITECTURE.md](ARCHITECTURE.md).

Releases use [changesets](.changeset/README.md): add one with `npx changeset` in your pull request,
then merge the "Version Packages" pull request that appears. That bumps `package.json` and
`Cargo.toml`, and `.github/workflows/release.yml` builds the binaries and publishes to npm and
crates.io (trusted publishing, no tokens).

An earlier pure-TypeScript engine is in the git history at commit `e8c67ce` (npm `everystate@0.1.0`).

## License

MIT
