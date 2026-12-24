# Conformance

Real TLC (`tla2tools.jar`) is the reference. Results below are for the Rust engine.

All of it in one command, against reference material pinned by commit and checksum:

```sh
scripts/fetch-refs.sh     # into $EVERYSTATE_REFS, default ./refs
cargo build --release
npm run gates             # -- --skip tlc leaves out the slow comparison with TLC's test models
```

The sections below name the script behind each gate; each takes the directory it checks as an optional
argument and otherwise finds it under `$EVERYSTATE_REFS`.

## tlaplus/Examples manifest

`npm run conformance:examples -- --max-runtime 5` (run from the Examples checkout, as the Examples CI runs TLC)

Models whose upstream runtime is 5 seconds or less: **122 of 122** match on result kind and exact
generated and distinct state counts.

- `byzpaxos/VoteProof` is held to 27,727 states generated, which is what TLC gives since its build of
  2026-12-14, and not to the manifest's 318,877 (`recounted` in the script). The distinct states are the same.
- State depth is not compared: the upstream numbers were recorded with several workers.
- The script passes `-Dtlc2.tool.impl.Tool.cdot=true`, as the Examples CI does for TLC; two models
  need action composition.
- Models up to 60 seconds: 161 of 161, measured before the last round of fixes and not repeated.
- The manifests record no result for the three models of mode `generate` (DiningPhilosophers_stats,
  SimTokenRing, SimKnuthYao), so the gate does not run them. They run with `-generate` and were compared with
  TLC by hand: the same 1001 states for DiningPhilosophers_stats with `num=10`, and the same statistics within
  sampling noise (the share of eating philosophers over 80,000 behaviours, the distribution of the steps to
  stabilization in SimTokenRing over 5,000, the sides of the die in SimKnuthYao over 6,000).
  `test/simulate.test.ts` holds what is deterministic in the mode.

## TLC's own `test-model` directory

`npm run conformance:tlc -- --cache test/tlc/tlc-cache.json --jobs 1`

Each model is run with TLC and with everystate; outcome, state counts and trace length are
compared. TLC's results are kept in `test/tlc/tlc-cache.json` (TLC 2026.11.06; without `--cache` every
model is run with live TLC), and the models that do not match are listed in
`test/tlc/expected-nonpass.txt`, which `npm run gates` enforces in both directions. **391 of 414** match.
5 are skipped because TLC itself times out. `pcal/Detlefs` takes about 40 of the 60 seconds allowed and may time out on a
slower machine; the expected list allows that.

| Reason for mismatch | Count | Specs |
|---|---|---|
| Result depends on TLC's random seed | 5 | `RandomElement`, `RandomElementXandY`, `RandomSubsetNext`, `SpanTreeRandom`, `Github648` |
| TLC fingerprints strings by low byte, so distinct states collide (not copied: it drops reachable states) | 3 | `Unicode*Fingerprint` |
| Java class module override | 1 | `UserModuleOverride` |
| SANY-only semantic errors | 4 | `suite/test212`, `213`, `214`, `217` |
| Large assumption suites on TLC value internals (12 of 443 assumptions of `EmptySetEqAssume` and 3 of 510 of `ValueSemanticsAssume` still differ: sets built from values that are not sets, such as `[1 -> 2]`, a record compared with a tuple, error texts for `Seq` and for more than 2^31 elements) | 3 | `EmptySetEqAssume`, `ValueSemanticsAssume`, `KSubsetAssume` |
| TLC has changed since: a function applied as a condition goes on once ([tlaplus#1532](https://github.com/tlaplus/tlaplus/issues/1532), 2026-12-14). TLC 7c00e6c gives everystate's 116,679 states generated, where the recorded TLC gave 2,337,457 | 1 | `VoteProof/MC` |
| TLC normalizes sets lazily | 1 | `NormalizationAssume` |

## pstack `statechart` corpus

`npm run conformance:statechart`

The unmodified script runs with `everystate java` standing in for Java: **33 of 33** charts and
reports are byte-identical to those recorded from TLC 2.19.

## Self-contained tests

`npm test`: the WebAssembly API (6 cases), the value pretty-printer against 337 outputs recorded
from the Java implementation, and the community-module operators (21 of 21 runnable fixtures).

## FuzzTLA

`fuzztla run` ([tlaplus/model-checker-hardening](https://github.com/tlaplus/model-checker-hardening))

FuzzTLA generates random modules and runs each with TLC and with another checker. Here the other checker is everystate, through FuzzTLA's generic-checker adapter (`-workers 1 -deadlock`).

The campaign of 2026-12-09:
- 3000 modules, property-based generation, seed 3788857194337649973.
- everystate at 96f1496.
- TLC 2026.12.06 (ee917f6).
- Disagreements were sorted with FuzzTLA's triager against its catalogue of known differences (`signatures/all-defects.toml`).

| | TLC | everystate |
|---|---:|---:|
| No error | 909 | 924 |
| Counterexample | 850 | 1551 |
| Error reported | 1239 | 523 |
| Crash | 2 | 2 |
| Summed checking time | 42 min | 1 min 24 s |

The two checkers agree on 2281 modules and differ on 716. All 716 fall in two classes of FuzzTLA's catalogue. Both are checks TLC makes before computing any state:

| Class | Modules | What TLC does |
|---|---:|---|
| `constant-false-invariant` | 654 | Refuses an invariant that is a constant-level formula equal to FALSE: error 2230, exit 151. |
| `constant-property-tlc-rejects` | 62 | Refuses a property it can decide without behaviors: "The property of P is equal to FALSE" (exit 151; the class says 150), or a tautology (exit 77). |

everystate at 96f1496 instead checked such an invariant or property against the states and reported a violation. It now decides them before the search as TLC does (SpecProcessor.processConstantDefns): TRUE is not checked, any other value is refused with TLC's message and exit 151, a name inside a property that is FALSE makes the spec "trivially false", and a property quantified over an empty set is a tautology (exit 77). Run again on all 716 modules (the modules printed by `fuzztla print --spec`, `-workers 1 -deadlock`), everystate gives TLC's exit status and first error line on each of them (654 invariants, 62 properties), with one worker and with four; at 96f1496 it did on 3. On all 62 property modules TLC 2026.11.06 gives "The property of P is equal to FALSE" with exit 151; the tautology was checked on small modules of our own (test/regress/cases.mjs, `constant-...`). Left as they are: TLC's warning for an invariant that is TRUE, code 1000 for the refusal in `-tool` output (TLC: 2230), and the place of what a `Print` in such a definition prints, which everystate prints before the `Parsing file` lines and TLC after `Starting...`.

The two crashes:
- **`Head(<<>>)` that both checkers crash on:** both exit 255. This is TLC's own known defect `tlc-002`.
- **`Head(<<>>)` in an operator argument that becomes part of the next state:** the argument is the value of a function constructor (`Variant` of the Variants module). TLC builds the function inside its value, and its second pass reports what fails there as "TLC was unable to fingerprint", exit 75. everystate exited with 255, the status of the error of `Head`; it now gives TLC's 75 and message, without TLC's stack trace.
- **`Head(<<>>)` in a function that TLC evaluates keep-lazy** (the function of `f[x]`, and whatever that value is made of): TLC does not build such a function inside a value, so its error is `Head`'s own, exit 255, where everystate gave 75 after the change above. It now evaluates the actions of the failing state again as TLC does and gives 255 when the error comes again outside a function value, with one worker and with four.

A second campaign, on 2026-12-10:
- 3000 new modules, property-based generation, seed 4876940245720186194.
- everystate at 5e44822 (main after #176; the conformance changes since the first campaign are #169 to #174).
- TLC 2026.12.06 (ee917f6), and the same triager and catalogue as above.

| | TLC | everystate |
|---|---:|---:|
| No error | 782 | 782 |
| Counterexample | 979 | 981 |
| Error reported | 1235 | 1235 |
| Crash | 4 | 2 |
| Summed checking time | 36 min 37 s | 1 min |

The two checkers agree on all 2996 modules that FuzzTLA compares. FuzzTLA leaves out the 4 modules where TLC crashed:
- **Two crashes that both checkers share** (`Head` and `Tail` of the empty sequence): both exit 255.
- **Two where TLC reports two errors:**
  - Each module has an invariant that the initial state violates, and a temporal property whose state predicate fails to evaluate on that state (a `CHOOSE` with no element; index 0 of a tuple).
  - TLC prints the evaluation error, then the invariant violation, and exits 255.
  - everystate reports the invariant violation and exits 12, with one worker and with four.
  - This is listed under known differences below.

FuzzTLA's own findings on everystate 0.4.6 (everystate-001 to everystate-004 in that repository) all give TLC's results since #157 to #160.

## Known differences from TLC

- `-json` has one name for a liveness violation, the first of the properties that the counterexample
  violates; the text names them all, as TLC does. (The Java stand-in prints "Temporal properties
  were violated." as TLC 2.19 does.)
- A name that is taken again where it is in scope is SANY's error (exit 150), except in these cases, which
  SANY refuses and everystate accepts:
  - The name comes from, or only through, a module that everystate brings, other than Naturals, Integers,
    Reals, Sequences, FiniteSets, Bags and TLC. TLCExt, the CommunityModules and the rest gain operators
    from release to release, and a specification written for an earlier release must keep working.
  - It is built in (`STRING`, `\cup`), from a standard module of which the user has a copy, that of a
    theorem an INSTANCE brings, or one that another module got from an INSTANCE or a theorem after a
    LOCAL INSTANCE.
  - It is taken again in a proof, in an ASSUME ... PROVE, by an operator parameter of an instance, by a
    RECURSIVE that its LET does not define, or by an EXTENDS or INSTANCE that brings it.

  The positions in the message can differ from SANY's (a standard module is named without a line), and the
  errors that SANY goes on to find in the uses of the name are not printed.
- TLC's warnings and the "Trace exploration spec path" line are not printed.
- Error messages about a value. TLC has some three hundred, and breaks the value into lines of 80 columns
  in nearly all of them. Here the messages of the standard modules' operators about an argument ("The
  second argument of @@ should be a function, but instead it is:"), of `Assert` and of a function applied
  outside its domain have TLC's words and its line breaks. Many others say the same thing in other words
  and print the value on one line: comparing values of different kinds, a field that a record does not
  have, a non-boolean condition, `Len` and `Append` of something that is not a sequence, an operator of
  `Integers` on a non-integer (TLC: "Cannot cast ...").
- `-coverage N`: of TLC's report, the lines for the initial predicates and the actions are printed
  (`<Init ...>: 3:6`, `<Inc ...>: 5:18`; -tool codes 2201, 2773, 2772, 2202, and 2777 for the last
  line after five minutes), once, at the end of the run. On 47 small models (test/coverage: every shape
  of action and initial predicate we know TLC to name differently, clean runs, invariant and action
  property violations, also under SYMMETRY, VIEW and a CONSTRAINT, deadlocks, evaluation errors in
  an action, an invariant and the initial states, a successor with an undefined variable, a temporal
  counterexample) and 18 models of tlaplus/Examples the lines are TLC's. Not done:
  - TLC's other lines: the number of distinct values of each variable, the lines for invariants,
    properties, constraints and action constraints, and the indented cost lines of every
    subexpression. TLC has no option that prints the report without them (any `-coverage N` with N >= 0
    prints all of it), so everystate's report is a part of TLC's. They need a count on every
    expression evaluated, which the compiled plans and the step cache do not have.
  - The reports during the run (every N minutes in TLC, at a progress report).
  - `-simulate`: TLC prints the report twice there, and after a violation its figures depend on how
    far the other threads got; everystate prints none.
  - A temporal property that TLC checks with a tableau (`P ~> Q`, `[](P => []Q)`): while TLC builds
    the graph it generates the successors of some states again and counts them, so its `generated`
    figures are higher than everystate's (SimpleAllocator: Request 183:702 in TLC, 183:576 here). The
    `distinct` figures agree, and so does everything for `[]<>P`, `<>[]P`, `<>P` and fairness.
  - After a temporal counterexample TLC adds the states it generates again along it, so the figures
    follow the behaviour printed: they are TLC's only when everystate prints the counterexample TLC
    prints, and TLC does not find the same one in every run.
  - What a `Print` in an action prints, TLC prints again when it generates the behaviour of a
    violation again (with and without `-coverage`); everystate does not.
  - A successor with an undefined variable: of the action that gave it, TLC counts every successor
    when it prints the behaviour; everystate those up to that one.
  - An intermediate state of `A \cdot B` is not counted for an action, and after a stack overflow
    nothing is added for the behaviour printed; neither was compared with TLC.
- `-continue`: the violations, their order and behaviours, the counts and the exit status 0 are TLC's
  (docs/TLC_NOTES.md 4.5). Different:
  - With several workers the violations of a level are printed when the level is done; TLC, and one
    worker, print each as it is found. A run that is killed or runs out of memory in that level does not
    show them. With `-json` such a run shows no violation at all, with any number of workers.
  - What ends the run is reported once, with the exit status it has without the option. TLC's
    `-continue` also turns off its guard against a second report, so it prints an evaluation error up
    to four times, with the violations of its second pass in between, and exits with the status of the
    last report. That is another one in three cases: an action that fails before the state has a
    successor is also "Deadlock reached" (TLC 11, here the error's status); an invariant that cannot be
    evaluated (TLC 255, or 14 for `Assert`; here 76); and a temporal counterexample found as a state is
    expanded is followed by an exception of TLC's own (TLC 255, here 12).
  - TLC evaluates the initial predicate and the actions again for every behaviour it prints, so what
    they print or set (`Print`, `TLCSet`) is repeated. Here it is not, and where an action has such an
    effect or uses `TLCGet`, `-coverage` adds nothing for those behaviours.
  - An error in a predicate of a temporal property is found at the next check of the graph, so
    violations behind the state TLC stops at may have been printed.
  - An ALIAS whose `_format` throws ends TLC's run at the first behaviour (255, `PrintTraceException`).
    Here the exception is printed for each behaviour and the run goes on.
- An initial state whose violation ends the run is printed with its variables; TLC applies the ALIAS.
- `TLCCache` in simulation: TLC's simulator keeps the value of a state-level expression on each state,
  so an expression that prints does so once per state there; everystate evaluates it at each use, as
  TLC's model checking does (once, where TLC's model checking evaluates it twice). The values, and so the
  verdicts, are the same.
- Periodic liveness checking (TLC's default, `-lncheck default`): TLC checks the partial state graph 3 s
  after the search starts and then once a minute, by the clock; everystate when 65536 states have been
  expanded and then at every fourfold growth. When such a check finds a violation, the run stops with
  exit status 13 in both, at a different point, so the state counts and the counterexample differ (TLC's
  differ from run to run). With `-lncheck final` both check once, on the complete graph.
- `TLCGet("level")` in a temporal property or a fairness condition: the exit status and the counts are
  those of TLC with one worker, with any number of workers here (771 properties on small graphs
  without a VIEW, with weak and strong fairness, all the same; docs/TLC_NOTES.md 7.6 says what the
  level is in each place, which is not the place of a state in a behaviour). The counterexample
  is chosen as TLC chooses it on that graph (`test/liveness/Levels`, 131 violated configurations,
  23 values of `-fp`: TLC prints one whatever `-fp` is in 46, and that is the one printed here in
  all 46; in 74 of the other 85 the one printed here is one of TLC's 23), and the message names no
  property where TLC's names none. TLC itself has no single verdict with several workers: the level of
  a state is that of the worker that finds it first. Under a VIEW its verdict can depend on `-fp`
  with one worker too, as other verdicts under a VIEW do: of 276 properties (4 values of `-fp`) TLC had one
  verdict in 259, the one given here, and in the other 17 its verdict changes with `-fp` (a
  violation, or a counterexample it cannot print, exit status 1) and the one here is one of them. Still different: under SYMMETRY and in
  simulation such a formula is checked as before, with a level that is not TLC's (simulation, a ring
  of four states, nine properties: four verdicts are TLC's); a next-state relation that reads the
  level itself, where TLC's counterexample is sometimes one it cannot print (one property of 20 on a
  6-state model: exit status 1 in 6 of 14 runs, each with the `-fp` TLC picked, 13 in the others;
  13 here); and the other keys of `TLCGet` (`"distinct"`, `"queue"`,
  `"generated"`, a register) in a temporal formula are read once before the search, where TLC reads
  them while it builds its graph. Inside `ENABLED`, `TLCGet("level")'` is 1 as in TLC, in invariants
  too.
- An expression that cannot be evaluated: the exit status, the state counts and the behaviour printed
  are TLC's (945 small models, each kind of error in each place, compared with TLC: 32 differ). The
  text of the message is often ours, and TLC's list of "nested expressions" is not printed, nor the
  stack trace after "TLC was unable to fingerprint" (an error in the body of a function constructor). Still
  different: an error in an invariant, constraint, VIEW or property on an initial state, where the
  error comes from inside a value (a tuple applied outside its domain, a stack overflow): TLC counts
  every initial state as generated, everystate those up to the failing one. An error in a predicate of
  a temporal property stops the search where TLC's stops, since TLC evaluates the predicates while
  it searches: exit 255 with TLC's counts and behaviour, also before a deadlock or a violation found
  later (`InitialLivenessEvaluationError`). An exception found by FuzzTLA:
  - In module c84a2ba1 of the campaign of 2026-12-09 (one where TLC crashed, which FuzzTLA does not compare), TLC exits 255 from its check of the property with a tableau, and everystate exits 75.
  TLC exits with 255 where it fails before it
  computes initial states (a definition that overrides itself, `CyclicRedefineVars`) or cannot print
  the state the error is in (`Github696b`); everystate meets these errors in the initial predicate
  and exits with 75.
  Whether a
  module's operator fails with its own error (255) or a general one (75) was compared with TLC for
  some 200 operator errors; still different are operators that refuse an argument in one and not in
  the other (`TLCSet` with a string, `SortSeq` with a value for its operator, `Seq(1)`,
  `BagUnion(1)`), `Assert` with a first argument
  that is not a Boolean (TLC: a failed assertion, 14), and `RandomElement`, `Permutations` and
  `BagToSet` of a set that cannot be enumerated (TLC: the module's error, here a general one). A
  successor with an undefined variable is counted as TLC counts it, but TLC also prints it as the last
  state, with `null` for the variable. The WebAssembly command (`wasm/cli.mjs`) exits with 255 for
  every evaluation error. The predicates of a property's tableau are asked of every state as in TLC,
  in TLC's order and up to the first that is false (`[]b ~> Bad` with `b` false never evaluates `Bad`,
  in both).
- How a value is printed depends, in TLC, on how it was made and not only on what it is; everystate has
  one form for equal values. Where they differ:
  - TLC remembers that a function was defined over an interval. `DOMAIN [i \in 2..3 |-> i]` is printed
    `2..3` by both, but after `EXCEPT`, or when the function comes from a variable of an earlier state,
    TLC still prints its domain `2..3` and everystate `{2, 3}`. `(2..3) \cup {}` is `{2, 3}` in TLC and
    `2..3` here.
  - A function with strings for its domain is printed as a record, `[a |-> 1]`, when every string is an
    identifier, and as `("5" :> 5)` otherwise, by both. TLC's record values are printed as records
    whatever the names are, and what `JsonDeserialize`, `ndJsonDeserialize`, `CSVRead` and `IOEnv` make
    is a record value: `[5 |-> 6, a b |-> 1]` for the JSON object `{"5": 6, "a b": 1}`, also after
    `EXCEPT`; here `("5" :> 6 @@ "a b" :> 1)`. (`[5 |-> 5]` cannot be written in a module, and
    `[n \in {"5"} |-> 5]` is `("5" :> 5)` in TLC too.)
  - `SUBSET Nat`, `[1..2 -> Nat]` and the like are printed as written; in TLC printing `SUBSET Nat` is an
    error ("Attempted to compute the number of elements in the overridden value Nat.").
- `RandomElement` and the `Randomization` module use a different generator.
- `TLCExt!Trace` in a state other than the one being expanded (under a prime, in a constraint): TLC
  builds it from a "current state" that an earlier evaluation of `Trace` can leave on an ancestor,
  and the behaviour then lacks states. With `[][P(Trace, Trace')]_v`, for one, `Trace'` on a step to
  a state seen before is two states long when the step before it led to a new state three or more
  deep. everystate always gives the behaviour to the state being expanded followed by the other
  state. In an ALIAS, TLC's `Trace'` cannot be evaluated, and on a temporal counterexample found
  during the search its `Trace` fails from the second state on; everystate gives the behaviour up to
  the state in both. In simulation `Trace` is an error (TLC: the behaviour simulated so far, each
  state with an `_action` field).
- `TLCGet("revision")` has the `timestamp` and the `date` of the TLC build followed, so a
  specification that asks for a TLC of some date or later is checked; `tag` is `"development"`,
  `count` is 0 and `calver` is `"everystate"` (TLC: its commit, the number of commits, its version).
  In `TLCGet("config")`, `install` is the path of the everystate binary (TLC: of its jar;
  `"unknown"` in the WebAssembly build) and `seed` in exhaustive checking is `"0"` (TLC draws one).
  A specification that starts another check with `java -jar install ...` or
  `java -cp install tlc2.TLC ...` (`IOExec`) runs everystate where `java` is everystate's stand-in;
  a real Java refuses the binary ("Invalid or corrupt jarfile") and the specification gets its
  exit value 1.
- The value of `DOMAIN f` is printed by what `f` is equal to: `1..n` when the domain is `1..n`, an
  enumerated set otherwise. TLC prints it by how `f` was made: `1..n` for a tuple or a sequence,
  `a..b` for `[i \in a..b |-> e]` (also after EXCEPT), an enumerated set for `[i \in {1, 2} |-> e]`
  and `1 :> a @@ 2 :> b`, which are equal to tuples. So with `F == [i \in 2..4 |-> i]` and
  `G == [i \in {1, 2} |-> i]`, `DOMAIN F` is `{2, 3, 4}` here and `2..4` in TLC, and `DOMAIN G` is
  `1..2` here and `{1, 2}` in TLC. (`DOMAIN` written in front of the constructor itself is the
  constructor's set in both.) The sets are equal and states have the same fingerprints.
- `conform` knows the actions by their own names also where they are parts of one action to TLC: an
  operator of an instance with substitutions (`I!Step`: a step is `Send`, not `I!Step`), a
  conjunction list with one item (`N == /\ A`: a step is `A`, not `N`).
- An operator of an instance that is defined in a LET (`LET J == INSTANCE M WITH ... IN J!Step`): TLC
  names the step `J!Step` and locates it at the definition of `J`; everystate names it after the
  definition the LET is in and locates it where the operator is applied.
- An operator constant replaced by a definition (`CONSTANT Op <- MyOp`) and applied as an action: TLC
  names the step `MyOp(3)` and locates it in the body of `MyOp`; everystate names it after the
  definition `Op(3)` is written in and locates it there.
- A POSTCONDITION whose definition is a constant, such as `Post == FALSE`: TLC rejects it after a
  run without a violation ("The post condition Post cannot be a constant.") and, after a violation,
  silently evaluates no postcondition at all. everystate evaluates it like any other.
- `RandomElement` of `SUBSET S` with 21 to 30 elements in S, or of a `kSubset` too large to enumerate,
  makes the subset at the position it draws. TLC builds the whole set first and fails when its heap
  cannot hold it (`RandomElement(kSubset(10, 1..30))`, 30 million subsets, with a 3 GB heap: "GC
  overhead limit exceeded" after three minutes).
- A `\E` at the top of the next-state relation over a set that is only walked (`SUBSET S` with more than
  26 elements in S, a large `kSubset`) is one action; TLC makes an action of every subset (for half a
  million in five seconds; for the 2^27 of 27 elements it was stopped after five minutes). The steps and
  their order are the same, but a trace names such a step by the whole `\E`, where TLC names it by the
  body or by the definition the body applies.
- Over such a set, or a filter of one, these still stop with an error where TLC walks the set (keeping
  at most a million elements of it): `{e : x \in S}`, `\A` in an action, `\subseteq` as a test, `\cup`
  and `\`, and whatever needs a function `[x \in S |-> e]` as a whole (comparing it, keeping it in a
  variable). Such a function can be applied.
- TLC's bound on a set it constructs (`-maxSetSize`, one million elements) is applied only to what a
  filter keeps of a set that cannot be built (`SUBSET S` with more than 26 elements in S, a large
  `kSubset`), and to a set of functions, records or tuples of more than 50 million elements; other
  sets may be larger than TLC allows. The option's value is checked as TLC checks it and then changes
  nothing, which a warning says (the member `warnings` of the `-json` result): a model that TLC stops
  with `-maxSetSize 100` is checked as without the option.
- Sets of 2^31 elements or more, which TLC cannot count, end a run with TLC's error (its text, its
  exception class, its exit status; under `-generate` its whole output). What still differs, of 270
  small models (27 uses of 10 such sets) compared with TLC:
  - `SUBSET S` with 27 to 30 elements in S, where something needs every subset at once: "Attempted to
    enumerate SUBSET of a set with 27 elements; this is too large." where TLC runs out of Java heap
    (with 1 GB; with enough memory it would go on).
  - TLC keeps a function `[x \in S |-> e]` and a `UNION` unevaluated until the state is fingerprinted,
    so it has counted the successor when the error comes: 2 states generated where everystate says 1
    (16 models). Under `-simulate` and `-generate`, which do not fingerprint, TLC goes on with such a
    value and everystate stops.
  - A value of an application that holds a function whose body fails (`<<<<[x \in S |-> e], 3>>>>[1]`) is
    an error here; TLC goes on until something asks for the function.
  - Where TLC answers without counting the set, or walks it, everystate stops with the overflow error:
    `S \cap {}`, `S \subseteq {}`, `RandomElement` of a set of functions, records or tuples, a filter
    `{x \in S : P}` of such a set or of an interval that is then enumerated, and `{e : x \in SUBSET S}`
    with 31 or more elements in S (TLC: "too many elements" after a million).
  - Where everystate answers and TLC stops: `\A` and `\E` over `0..2147483647` (walked here; TLC:
    "Size of interval value exceeds the maximum representable size"), such an interval as the value
    of a variable or compared with itself, and printing `[1..2 -> SUBSET (1..31)]`.
  - `x' \in {y \in SUBSET (1..31) : P}` under `-generate` is the overflow error; TLC filters the 2^31
    subsets one by one. A `\E` over such a set at the top of the next-state relation is an error at
    the first step; TLC makes an action of every subset first and does not finish.
  - Errors of `Cardinality` and `RandomElement` under `-simulate` are printed inside "TLC threw an
    unexpected exception"; TLC prints them without it.
  - Where TLC fails and everystate may run out of memory: a set of 1 to 50 million functions, records
    or tuples that is built (`\E y \in [1..25 -> {0, 1}] : P` inside an expression; TLC: "too many
    elements"), and an interval of up to 2^31 - 1 integers that is built (`(1..2147483647) = {}`: 32 GB;
    TLC runs out of Java heap).
  - `x' \in [{} -> 0..2147483647]` under `-generate` gives the one function; TLC fails on the range.
  - A model with more states than fit in memory (`x' \in SUBSET (1..28)` in exhaustive checking) still
    ends when the memory does: TLC writes its states to disk and goes on.
- `-Xmx` limits the memory of the whole process, where the JVM limits its heap. TLC keeps its queue, and
  the fingerprints that do not fit, on disk, so a model can finish in TLC under a size that stops
  everystate: one of 6,250,000 small states (`Large` in test/xmx.test.ts) does with `-Xmx64m`.
  - `-dump` counts: the file is made after the search and before the result is printed, and a run that
    exceeds the limit there has no result. The stack in use counts: a recursion without end can reach a
    limit of 1 GB or less before it is a stack overflow. On Windows, memory that is paged out does not count.
  - Without the option there is no limit (the JVM: a quarter of the machine's memory). `JAVA_TOOL_OPTIONS`,
    `-XX:MaxHeapSize` and `-XX:MaxRAMPercentage` are not read, and only checking and simulation are
    limited, not `conform`, the PlusCal translator or SANY's stand-in.
  - The run always ends with message 1001 ("Java ran out of memory.") and exit status 255, as TLC does when
    its heap runs out in a step, an invariant or an assumption. Elsewhere TLC varies: 1002 and 255 in an
    invariant of an initial state, "Java heap space" and 75 in the initial predicate, 1003 and 1 in the
    liveness check, and in simulation a `java.lang.OutOfMemoryError` after which it hangs.
  - The message has one more line, with that exception's name, the limit and the distinct states at the
    last count (every 1024 expanded states, or every level with workers; `-json` has the counts of that
    moment, and zeros in simulation and until the initial states are complete). TLC's behaviour up to that
    point and its statistics are not printed.
  - The limit ends when the result begins to be printed, so it does not apply to an ALIAS or to a
    POSTCONDITION after a violation.
- Community modules. Every operator that TLC computes with a Java override is computed natively, except
  `SVG!NodesOfDirectedMultiGraph`, which is an error: TLC lays the graph out with a library.
  - `GraphViz!DotDiGraph` names a node by TLC's fingerprint of its value, which depends on a polynomial
    that TLC draws at random for every run unless `-fp N` names one. everystate uses the one of `-fp N`,
    and polynomial 0 without the option; the strings are then TLC's. A node that is or contains a model
    value is an error: its fingerprint is the number TLC's JVM gave the name.
  - `CBOR`: bytes, values and error messages are TLC's. Two things differ because of the values
    themselves: a set of values that cannot be compared (`{1, "a"}`) is an error when it is built, where
    TLC can still encode it, and a string is a sequence of Unicode characters, so `SubSeq` cannot cut a
    character above U+FFFF in two as TLC's UTF-16 strings allow (TLC then refuses to encode the half).
    `FromCBOR` knows a model value of `TLCExt!TLCModelValue` once that expression has been evaluated. TLC
    evaluates every constant definition before anything else, so `M == TLCModelValue("m")` is enough
    for it; here `M` must have been used before the bytes are decoded, or the model value is an error.
    Errors of the file system, and of a set that is not a constant like `Nat` and cannot be enumerated,
    have other words than TLC's.
  - `Json!ToJsonObject` and `ToJsonArray` depend, in TLC, on how a value was made and not only on what
    it is: `ToJsonObject(<<4, 5>>)` is `{"0":4,"1":5}` and `ToJsonObject([i \in 1..2 |-> i + 3])` is
    `[4,5]`, and `ToJsonArray([a |-> 1])` is an error where `ToJsonArray("a" :> 1)` is `{"a":1}`.
    everystate has one form for equal values and gives the second answer of each pair, and `{}` for the
    empty sequence.
  - `Json!JsonDeserialize` and `ndJsonDeserialize` read JSON as its grammar has it. TLC reads it with
    Gson, which also takes strings in single quotes, member names without quotes, `;` for `,`, `=` and
    `=>` for `:`, and `NaN` (as the string `"NaN"`): each of these is an error here ("Malformed JSON",
    exit status 10). A `\u` escape for half of a pair without the other half is U+FFFD here, as a
    string is a sequence of Unicode characters, and the half itself in TLC.
  - `CSV!CSVRead` of a line with fewer fields than there are column names: TLC makes a record with all
    the names and the fields there are, which fails when it is sorted or the missing field is read
    ("Index 2 out of bounds for length 2"). So printing it, comparing it with a record of as many fields
    or keeping it in a variable fails in TLC, while `Len` of the result, the other lines and the fields
    that are there can be used. everystate gives a record without the last columns: the fields that are
    there read the same and a missing one is an error too, but the record as a whole is a value. A column
    named twice is the same kind of record in TLC ("Field name a occurs multiple times in record." when
    it is sorted); here the first one counts.
  - An operator argument whose body is a number or a string (`FoldSet(LAMBDA x, y : 7, 0, S)`) makes TLC's
    overrides fail ("Cannot cast tlc2.value.impl.IntValue to tlc2.value.impl.OpValue"); here it is an
    operator like any other.
- Reproductions of behaviours fixed during the port are in `test/regress/port/` and run as part of `npm test`.
