// Small specifications from bug reports, each with the result Java TLC gives (exit status, states generated,
// distinct states). test/regress.test.ts runs them with every evaluator setting.
//
// A case gives its root module either inline (`tla`) or as a file under test/regress (`file`), and its
// configuration either inline (`cfg`) or as the file next to the module (`<module>.cfg`, when `cfg` is absent).
// `also` lists further module files the root module extends or instantiates.
const m = (name, ext, body) => `---- MODULE ${name} ----\nEXTENDS ${ext}\n${body}\n====\n`;
const INV = 'INIT Init\nNEXT Next\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n';
const INV0 = 'INIT Init\nNEXT Next\nINVARIANT Inv\n';
// issue 10: a definition whose value is a lazy filtered set, first read inside Print, kept its first value
const stale = (R, Inv, extra = '') => m('T', 'TLC, FiniteSets, Naturals', `VARIABLE b\n${extra}\nR == ${R}\nId(x) == x\nInit == b = FALSE\nNext == b' = TRUE\nInv == ${Inv}`);
const P = 'Print(0, R = {})';
// issue 43: invariants that name one another
const SHARED = `VARIABLES x, y
TypeOK == x \\in 0..3 /\\ y \\in 0..5
Tight == x \\in 0..3 /\\ y \\in 0..2
Small == TypeOK /\\ x + y < 5
Loose == TypeOK /\\ x + y < 7
Nested == \\A i \\in 0..1 : TypeOK /\\ (Small => x + y + i < 5)
TightSmall == Tight /\\ x + y < 5
NotTight == ~Tight \\/ y < 2
Step == ENABLED (x' = x + 1 /\\ y' = y /\\ TypeOK')
Init == x \\in 0..1 /\\ y \\in 0..1
Next == \\/ x < 3 /\\ x' = x + 1 /\\ y' = y
        \\/ y < 3 /\\ y' = y + 1 /\\ x' = x`;
// searches among values of several kinds (`search-...` below): `a` and `b` are model values
const SEARCH_CFG = 'INIT Init\nNEXT Next\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\nCONSTANTS a = a b = b\n';
const SEARCH = Inv => m('SearchKinds', 'Naturals, TLC', `CONSTANTS a, b
VARIABLE x
S == {a, 1, 2, b, 3}
F == (a :> 10) @@ (1 :> 11) @@ (b :> 12) @@ (2 :> 12) @@ (5 :> 15)
G == [i \\in {0, 2, 4, 6} |-> i * i]
W == {"s", "t", "u"}
Init == x = 0
Next == x < 7 /\\ x' = x + 1
Inv == ${Inv}`);
// values of several kinds in one set, equality or function (`mixed-...` below): `a` and `b` are model
// values, `a_1`, `a_2` and `b_1` typed ones. TLC answers or refuses by which values it compares, which
// depends on the order of the elements of a set it has not sorted yet.
const MIXED_CFG = 'INIT Init\nNEXT Next\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\nCONSTANTS a = a b = b a_1 = a_1 a_2 = a_2 b_1 = b_1\n';
const MIXED = (Inv, Init = 'x = 0', Next = "x < 2 /\\ x' = x + 1") => m('MixedKinds', 'Naturals, TLC, FiniteSets, Sequences', `CONSTANTS a, b, a_1, a_2, b_1
VARIABLE x
R == {1, <<2>>}
R2 == {a_1, a_2, b_1}
In(T) == 1 \\in T
F == (a :> 10) @@ (1 :> 11) @@ (b :> 12) @@ (2 :> 12) @@ (5 :> 15)
K == [i \\in {<<1, "a">>, <<2, 3>>, <<3, 3>>} |-> 1]
Init == ${Init}
Next == ${Next}
Inv == ${Inv}`);
const MIXED_ANSWERS = [
  'a \\notin {a_1, a_2, b_1}', '1 \\in {1, 2, <<3>>, 4, 5}', '2 \\in {1, 2, <<3>>, 4, 5}', '1 \\in {1, "x"}', '1 \\in {1, 1, <<2>>}',
  'a \\notin {1, "x", <<2>>}', 'a_1 \\in {a_1, b_1}', '1 \\in R', 'In(R)', 'In({1, <<2>>})', 'a \\notin R2', '1 \\in <<{1, <<2>>}>>[1]',
  '1 \\in [p |-> {1, <<2>>}].p', 'LET T == {1, <<2>>} IN (1 \\in T) /\\ (1 \\in T)', '\\A y \\in {1} : y \\in {1, <<2>>}',
  '1 \\in {IF y = 1 THEN 1 ELSE <<y>> : y \\in {1, 2}}', '{1} \\subseteq {1, <<2>>}', '{1, 2} \\subseteq {1, 2, <<3>>}',
  '{1} \\in SUBSET {1, <<2>>}', '{1} \\in {{1}, {1, <<2>>}}', 'IsFiniteSet({1, <<2>>})',
  '1 \\in ({a} \\cup {1})', 'a \\in ({1} \\cup {a})', 'Cardinality({a, 1} \\cup {b, 1}) = 3', '1 \\in ({1, <<2>>} \\ {a})',
  '1 \\in ({1, <<2>>} \\cup {1})', '1 \\in ({} \\cup {1, <<2>>})', '1 \\in ({1, <<2>>} \\cup {a})',
  '<<1, 1>> \\in {1, <<2>>} \\X {1}', '<<1>> \\in Seq({1, <<2>>})', '[p |-> 1] \\in [p : {1, <<2>>}]', '<<1, 1>> \\in [{1, 2} -> {1, <<2>>}]',
  'a \\notin {1, 2} \\X {1}', 'a \\notin Seq({1})', 'a \\notin [p : {1}]', 'a \\notin [{1} -> {1}]', 'a \\notin Nat', 'a \\notin STRING',
  'a \\notin BOOLEAN', 'a \\notin 1..3', '"s" \\notin 3..1', 'a_1 \\notin 3..1', 'a_1 \\notin {}', 'a \\notin {y \\in Nat : y > 0}',
  '[p |-> 1] \\notin {<<1, 2>>}', '<<1, 2>> \\in {<<1, 2>>, [p |-> 1]}', '[p |-> 1] \\in {<<1, 2>>, [p |-> 1]}', '[p |-> 1] \\in {[p |-> 1], <<1, 2>>}',
  'Cardinality({[p |-> 1], <<1, 2>>}) = 2', 'Cardinality({[p |-> 1], (a :> 1)}) = 2', 'Cardinality({<<1>>, (2 :> 1), (0 :> 1)}) = 3',
  '<<>> \\notin {[p |-> 1]}', '[q |-> 2] \\notin {<<1, 2>>, <<3, 4>>}',
  '<<1, 2>> # [p |-> 1]', '<<1>> # (2 :> 1)', '(2 :> 1) # <<1>>', '(a :> 1) # [p |-> 1]', '(1 :> 1 @@ 3 :> 3) # [p |-> 1]', '<<>> = [p \\in {} |-> 1]',
  'a # <<1>>', 'a_1 # a', 'a # a_1', '{a_1, a} # {b_1}', '<<a_1, 1>> # <<a_2, "s">>', '{1, 2} # {"a"}', '[p |-> 1, q |-> "x"] # [p |-> 2, q |-> 3]',
  '(a :> 1) # (1 :> 1)', '(1 :> 1) # (a :> 1)', '[i \\in {1, 2} |-> 0] # [n \\in {a, b} |-> 0]', '[n \\in {a, b} |-> 0] # [i \\in {1, 2} |-> 0]',
  '[n \\in {"p", "q"} |-> 0] # [n \\in {a, b} |-> 0]', '(1 :> 1) \\in {(a :> 1), (1 :> 1)}', '<<>> # [p |-> 1]',
  'F[a] = 10', 'F[1] = 11', 'K[<<2, 3>>] = 1', 'K[<<3, 3>>] = 1', '[i \\in {1, "s"} |-> i][1] = 1',
];
const MIXED_REFUSALS = [
  '4 \\in {1, 2, <<3>>, 4, 5}', '<<3>> \\in {1, 2, <<3>>}', '1 \\in {"x", 1}', 'a_2 \\in {a_1, b_1}', 'a_1 \\in {a, b, 1}', '1 \\in {a_1, a}',
  '"x" \\in {a, 1, 2, b, 3}', '<<2>> \\in R', 'Cardinality({1, 2, <<3>>}) = 3', '{1, 2, <<3>>} = {1}', '\\E y \\in {1, 2, <<3>>} : y = 1',
  '1 \\in ({1, <<2>>} \\cup {3})', '1 \\in ({3} \\cup {1, <<2>>})', '1 \\in ({1, <<2>>} \\cap {1})', '1 \\in ({1, <<2>>} \\ {5})',
  '1 \\in ({1, 2} \\ {1, <<2>>})', '1 \\in ({1} \\cup {"s"})', '{1, <<2>>} \\subseteq {1, <<2>>}', '{3} \\subseteq {1, 2, <<3>>}',
  '{1} \\in {{1, <<2>>}, {1}}', '1 \\in {y \\in {1, <<2>>} : TRUE}', '1 \\in {y : y \\in {1, <<2>>}}', '2 \\in {IF y = 1 THEN 1 ELSE <<y>> : y \\in {1, 2}}',
  'LET T == {1, <<2>>} IN 1 \\in T /\\ Cardinality(T) = 2', '1 \\in UNION {{1, <<2>>}, {3}}', '{1, <<2>>} # {}', 'x \\in {0, 1, <<2>>}', 'x \\in {<<2>>, 0, 1}',
  '1 \\in {1, 2} \\X {1}', 'a_1 \\in {1, 2} \\X {1}', '[p |-> 1] \\in Seq({1})', '<<1>> \\in [p : {1}]', '{1} \\in [{1} -> {1}]', '"s" \\in Nat', 'a_1 \\in Nat',
  '1 \\in STRING', '"s" \\in 1..3', 'a_1 \\in 1..3', '<<1>> = [p |-> 1]', '<<1>> = ("s" :> 1)', '1 = <<1>>', '{} = <<>>', 'a_1 = <<1>>',
  'a_1 = b_1', '{a_1} = {b_1}', '<<1, a_1>> = <<"s", a_2>>', '[p |-> 1, q |-> "x"] = [p |-> 1, q |-> 3]', '{1} = {"a"}', '1..2 = {"a", "b"}', '{1, "a"} = {1, "a"}',
  'F["s"] = 1', 'F[a_1] = 1', 'F[<<1>>] = 1', 'K[<<1, 5>>] = 1', '(1 :> 2 @@ "s" :> 3)[1] = 2', '<<1, 2>>[a] = 1', '[p |-> 1][1] = 1',
  '[i \\in {1, "s"} |-> i] = <<>>', '[i \\in {1, <<2>>} |-> i][2] = 2', '[F EXCEPT !["s"] = 1][1] = 1',
];
// a set that cannot be sorted as the value of a variable, or met while a state is computed: [Init, Next]
const MIXED_STATES = [
  ['x = 0', "x = 0 /\\ x' = {1, <<2>>}"], ['x = 0', "x = 0 /\\ x' \\in {{1, <<2>>}}"], ['x = 0', "x = 0 /\\ x' \\in {1, <<2>>}"],
  ['x = 0', "x = 0 /\\ 1 \\in {1, <<2>>} /\\ x' = 1"], ['x = 0', "x = 0 /\\ 3 \\in {1, <<2>>} /\\ x' = 1"], ['x = 0', "x = 0 /\\ x' \\in {a_1, b_1}"],
  ['x = {1, <<2>>}', "x' = x"], ['x \\in {1, <<2>>}', "x' = x"], ['x \\in {{1, <<2>>}}', "x' = x"], ['x = 0 \\/ x = {1, <<2>>}', "x' = x"],
  ['x = {1} \\cup {"a"}', "x' = x"], ['x = <<1, {1, <<2>>}>>', "x' = x"],
];
// evaluation errors: E(v) fails for v = 2, in each place TLC evaluates an expression of the specification.
// TLC's exit status depends on the kind of error and on what its second pass over the state meets
// (a general error, one of a standard module's operators, Assert, a stack overflow)
const FAILS = { tuple: '<<1, 1>>[v + 1] = 1', function: '[i \\in {0, 1, 3} |-> 1][v] = 1', head: 'v # 2 \\/ Head(SubSeq(<<1>>, v, 1)) = 1', assert: 'Assert(v # 2, "boom")', overflow: 'v # 2 \\/ Rec(v) = 1' };
const NEXT = "x' = (x + 1) % 4 /\\ y' \\in {0, 1}", NEXT1 = "x' = (x + 1) % 4 /\\ y' = y", NEXT2 = `(${NEXT}) \\/ (E(x) /\\ x' = x /\\ y' = 1 - y)`;
const INIT4 = 'x = 0 /\\ y \\in {0, 1, 2, 3}';
const PLACES = {
  init: { init: INIT4 + ' /\\ E(y)' },
  'init-value': { init: 'y \\in {0, 1, 2, 3} /\\ x = (IF E(y) THEN 0 ELSE 0)' },
  next: { next: 'E(x) /\\ ' + NEXT },
  'next-primed': { next: NEXT + " /\\ E(x')" },
  'next-second-action': { next: NEXT2 },
  'next-second-action-after-violation': { next: NEXT2, defs: 'Inv == x < 3', cfg: 'INVARIANT Inv' },
  'next-deadlock': { next: "E(x) /\\ x < 1 /\\ x' = x + 1 /\\ y' = y" },
  invariant: { defs: 'Inv == E(x)', cfg: 'INVARIANT Inv' },
  'invariant-one-successor': { next: NEXT1, defs: 'Inv == E(x)', cfg: 'INVARIANT Inv' },
  'invariant-two-states': { defs: 'Inv == E(x + y)', cfg: 'INVARIANT Inv' },
  'invariant-then-violation': { next: "x' = (x + 1) % 4 /\\ y' \\in {0, 1, 2}", defs: 'Inv == E(x + y) /\\ ~(x = 2 /\\ y = 2)', cfg: 'INVARIANT Inv' },
  'invariant-second': { defs: 'Inv0 == x \\in 0..3\nInv == E(x)', cfg: 'INVARIANT Inv0\nINVARIANT Inv' },
  'invariant-initial-state': { init: INIT4, defs: 'Inv == E(y)', cfg: 'INVARIANT Inv' },
  'invariant-out-of-model': { defs: 'Con == x < 2\nInv == E(x)', cfg: 'CONSTRAINT Con\nINVARIANT Inv' },
  constraint: { defs: 'Con == E(x)', cfg: 'CONSTRAINT Con' },
  'constraint-initial-state': { init: INIT4, defs: 'Con == E(y)', cfg: 'CONSTRAINT Con' },
  'action-constraint': { defs: "AC == E(x')", cfg: 'ACTION_CONSTRAINT AC' },
  'action-property': { defs: "AP == [][E(x')]_<<x, y>>", cfg: 'PROPERTY AP' },
  'action-property-one-successor': { next: NEXT1, defs: "AP == [][E(x')]_<<x, y>>", cfg: 'PROPERTY AP' },
  'action-property-seen-state': { defs: "AP == [][x = 3 => E(x' + 2)]_<<x, y>>", cfg: 'PROPERTY AP' },
  view: { defs: 'View == <<x, y, E(x)>>', cfg: 'VIEW View' },
  'view-initial-state': { init: INIT4, defs: 'View == <<x, y, E(y)>>', cfg: 'VIEW View' },
  assume: { defs: 'ASSUME \\A v \\in {1, 2} : E(v)' },
  postcondition: { defs: 'Post == E(2)', cfg: 'POSTCONDITION Post' },
  'property-initial-state': { init: INIT4, defs: 'IP == E(y)', cfg: 'PROPERTY IP' },
  'property-always': { defs: 'TP == []E(x)', cfg: 'PROPERTY TP' },
  'property-eventually': { defs: 'TP == <>(E(x) /\\ x = 3)', cfg: 'PROPERTY TP' },
  'property-eventually-always': { defs: 'TP == <>[]E(x)', cfg: 'PROPERTY TP' },
  'property-leads-to': { defs: 'TP == (x = 0) ~> (E(x) /\\ x = 3)', cfg: 'PROPERTY TP' },
  'property-eventually-step': { defs: "TP == <><<E(x) /\\ x' = 3>>_<<x, y>>", cfg: 'PROPERTY TP' },
  'fairness-weak': { spec: 'Init /\\ [][Next]_<<x, y>> /\\ WF_<<x, y>>(E(x) /\\ Next)', defs: 'TP == <>(x = 3)', cfg: 'PROPERTY TP' },
  'fairness-strong': { spec: "Init /\\ [][Next]_<<x, y>> /\\ SF_<<x, y>>(Next /\\ E(x'))", defs: 'TP == <>(x = 3)', cfg: 'PROPERTY TP' },
};
// (where TLC's second pass over the initial states counts states that its first pass did not reach, we differ)
const NOT_YET = ['invariant-initial-state-tuple', 'invariant-initial-state-overflow', 'constraint-initial-state-tuple', 'constraint-initial-state-overflow',
  'view-initial-state-overflow', 'property-initial-state-tuple', 'property-initial-state-overflow'];
const evalErrors = Object.entries(PLACES).flatMap(([place, p]) => Object.entries(FAILS).map(([kind, e]) => ({
  name: `eval-error-${place}-${kind}`,
  cfg: (p.spec ? 'SPECIFICATION Spec\n' : 'INIT Init\nNEXT Next\n') + (p.cfg ? p.cfg + '\n' : ''),
  tla: m('M', 'Naturals, Sequences, TLC', `VARIABLES x, y\nRECURSIVE Rec(_)\nRec(n) == Rec(n + 1) + 1\nE(v) == ${e}\nInit == ${p.init ?? 'x = 0 /\\ y \\in {0, 1}'}\nNext == ${p.next ?? NEXT}\n${p.spec ? 'Spec == ' + p.spec + '\n' : ''}${p.defs ?? ''}`),
}))).filter(c => !NOT_YET.includes(c.name.slice(11)));
// an operator whose Java method fails in TLC with an exception that is not the module's own: a general error like
// any other (75 after TLC's second pass, where a module's own error gives 255), whatever our text for it is
const javaErrors = Object.entries({ tlcget: 'TLCGet("nosuch")', 'random-element': 'RandomElement({})', 'is-finite-set': 'IsFiniteSet(1)', max: 'Max({})', not: 'Not("a")' }).map(([n, e]) => ({
  name: 'eval-error-java-method-' + n, cfg: 'INIT Init\nNEXT Next\n',
  tla: m('M', 'Naturals, FiniteSets, TLC, FiniteSetsExt, Bitwise', `VARIABLES x, y\nInit == x = 0 /\\ y \\in {0, 1}\nNext == (${NEXT}) \\/ (x = 2 /\\ (${e}) = (${e}) /\\ x' = x /\\ y' = 1 - y)`),
}));
// a successor with an undefined variable: TLC has counted it, and has dealt with the successors found before it
const incomplete = Object.entries({ 'second-action': "(x < 3 /\\ x' = x + 1 /\\ y' = y) \\/ (x = 1 /\\ x' = 5)", 'first-action': "(x = 1 /\\ x' = 5) \\/ (x < 3 /\\ x' = x + 1 /\\ y' = y)",
  'one-action': "x < 3 /\\ \\E i \\in 1..3 : x' = x + i /\\ (i # 2 => y' = y)" }).map(([n, next]) => ({
  name: 'incomplete-successor-' + n, cfg: 'INIT Init\nNEXT Next\n', tla: m('M', 'Naturals', `VARIABLES x, y\nInit == x = 0 /\\ y = 0\nNext == ${next}`),
}));
// a set that TLC cannot count (2^31 elements or more) or will not build (a set of functions or records of more
// than a million elements), met in the third state: a general error with the states counted by then
const hugeSets = Object.entries({ interval: '(0..2147483647) = {}', subset: 'SUBSET (1..31) = {}', 'choose-functions': '(CHOOSE f \\in [1..31 -> {0, 1}] : TRUE) = <<>>',
  'cardinality-product': 'Cardinality((1..70000) \\X (1..70000)) = 0', 'forall-records': '\\A r \\in [a: 1..70000, b: 1..70000] : r = r', 'image-interval': '{<<i>> : i \\in 0..2147483647} = {}' }).map(([n, e]) => ({
  name: 'huge-set-' + n, cfg: 'INIT Init\nNEXT Next\n', tla: m('M', 'Naturals, FiniteSets', `VARIABLE x\nInit == x = 0\nNext == (x < 4 /\\ x' = x + 1) \\/ (x = 2 /\\ ${e} /\\ x' = 0)`),
}));
const INVS = invs => `INIT Init\nNEXT Next\nINVARIANTS ${invs}\nCHECK_DEADLOCK FALSE\n`;
// a process that logs where it started: strings, numbers and tuples in the state
const LOG = "VARIABLES phase, n, log\nInit == phase = \"idle\" /\\ n = 0 /\\ log = <<>>\nStart == phase = \"idle\" /\\ n < 4 /\\ phase' = \"busy\" /\\ log' = <<phase, n>> /\\ UNCHANGED n\nStep == phase = \"busy\" /\\ phase' = (IF n = 3 THEN \"late\" ELSE \"idle\") /\\ n' = n + 1 /\\ UNCHANGED log\nReset == phase = \"late\" /\\ phase' = \"idle\" /\\ n' \\in 0..2 /\\ log' = <<>>\nNext == Start \\/ Step \\/ Reset";
// issue 63: an action property and an invariant found to hold for thousands of combinations of the values
// they read (the memos of stepmemo.rs), also with the action false and the subscript unchanged; `t` is
// read by neither, so every combination comes back
const WIDE = (prop, sub = 'vars') => m('T', 'Naturals', `VARIABLES x, y, t\nvars == <<x, y>>\nInit == x = 0 /\\ y = 0 /\\ t = 0\nNext == \\/ x < 40 /\\ x' = x + 1 /\\ UNCHANGED <<y, t>>\n        \\/ y < 40 /\\ y' = y + 1 /\\ UNCHANGED <<x, t>>\n        \\/ t < 2 /\\ t' = t + 1 /\\ UNCHANGED <<x, y>>\nSpec == Init /\\ [][Next]_<<x, y, t>>\nInv == x + y <= 80\nProp == [][${prop}]_${sub}`);
const WIDE_CFG = 'SPECIFICATION Spec\nINVARIANT Inv\nPROPERTY Prop\nCHECK_DEADLOCK FALSE\n';
export const cases = [
  { name: 'issue18-cardinality-of-nested-filter', cfg: INV, tla: m('T', 'FiniteSets, Naturals', `Keys == {"p", "q"} \\X {"x", "y"}\nVARIABLE on\nInit == on = [k \\in Keys |-> FALSE]\nNext == \\E k \\in Keys : on' = [on EXCEPT ![k] = TRUE]\nOpen == {k \\in Keys : on[k]}\nInv == Cardinality({k \\in Open : k[1] = "p"}) <= 1`) },
  ...[['cross', '{k \\in {0} \\X {0} : b}'], ['tuple-pattern', '{<<x, y>> \\in {0} \\X {0} : b}'], ['subset', '{k \\in SUBSET {0} : b}'], ['fcnset', '{f \\in [{0} -> {0}] : b}'],
    ['recset', '{r \\in [a : {0}] : b}'], ['named-base', '{k \\in S : b}', 'S == {0} \\X {0}'], ['explicit', '{k \\in {0} : b}'], ['interval', '{k \\in 0..0 : b}']]
    .map(([n, R, extra]) => ({ name: 'issue10-print-' + n, cfg: INV, tla: stale(R, P, extra) })),
  ...[['printt', 'PrintT(R) /\\ R = {}'], ['cardinality', 'Print(0, Cardinality(R) = 0)'], ['exists', 'Print(0, ~\\E k \\in R : TRUE)'], ['plain', 'R = {}'], ['id', 'Id(R) = {}']]
    .map(([n, Inv]) => ({ name: 'issue10-inv-' + n, cfg: INV, tla: stale('{k \\in {0} \\X {0} : b}', Inv) })),
  // issue 3: a lazy filtered set assigned in Init reads a variable assigned by an earlier conjunct
  { name: 'issue3-init-filter', cfg: 'INIT Init\nNEXT Next\n', tla: m('T', 'Naturals', `VARIABLES a, y\nInit == /\\ a = TRUE\n        /\\ y = {row \\in {1, 2} \\X {3} : a}\nNext == UNCHANGED <<a, y>>`) },
  { name: 'issue3-init-filter-in-definition', cfg: 'INIT Init\nNEXT Next\n', tla: m('T', 'Naturals', `VARIABLES a, y\nF == {row \\in {1, 2} \\X {3} : a}\nInit == /\\ a \\in {TRUE, FALSE}\n        /\\ y = F\nNext == UNCHANGED <<a, y>>`) },
  { name: 'issue3-init-filter-nested', cfg: 'INIT Init\nNEXT Next\n', tla: m('T', 'Naturals', `VARIABLES a, y\nInit == /\\ a \\in {TRUE, FALSE}\n        /\\ y = <<[f |-> {row \\in {1, 2} \\X {3} : a}], {{s \\in SUBSET {1} : a}}>>\nNext == UNCHANGED <<a, y>>`) },
  { name: 'issue3-init-filter-in-choice', cfg: 'INIT Init\nNEXT Next\n', tla: m('T', 'Naturals', `VARIABLES a, y\nInit == /\\ a \\in {TRUE, FALSE}\n        /\\ y \\in {{row \\in {1, 2} \\X {3} : a}, {}}\nNext == UNCHANGED <<a, y>>`) },
  // the same in a step, with the predicate on the old and on the new state
  { name: 'next-filter-of-old-state', cfg: INV, tla: m('T', 'Naturals, FiniteSets', `VARIABLES n, y\nInit == n = 0 /\\ y = {}\nNext == /\\ n < 3 /\\ n' = n + 1\n        /\\ y' = {p \\in (0..3) \\X (0..1) : p[1] <= n}\nInv == Cardinality(y) = 2 * n`) },
  { name: 'next-filter-of-new-state', cfg: INV, tla: m('T', 'Naturals, FiniteSets', `VARIABLES n, y\nInit == n = 0 /\\ y = {}\nNext == \\E d \\in 1..2 : /\\ n < 4 /\\ n' = n + d\n        /\\ y' = {p \\in (1..6) \\X (0..1) : p[1] <= n'}\nInv == Cardinality(y) = 2 * n`) },
  { name: 'filter-in-let-used-twice', cfg: INV, tla: m('T', 'Naturals, FiniteSets', `VARIABLES n, y\nInit == n = 0 /\\ y = {}\nNext == LET S == {p \\in (0..3) \\X (0..1) : p[1] < n'} IN /\\ n < 3 /\\ n' = n + 1 /\\ y' = S \\cup y\nLive == {p \\in (0..3) \\X (0..1) : p[1] < n}\nInv == y = Live /\\ Cardinality(Live) = 2 * n`) },
  { name: 'issue15-exists-over-filtered-function-set', cfg: 'SPECIFICATION Spec\nINVARIANT Sound\n', file: 'Issue15.tla' },
  // behaviours fixed while porting (test/regress/port): parser rules, lazy sets, ALIAS, INSTANCE of an extended module
  { name: 'port-alias', file: 'port/Alias.tla' },
  { name: 'port-axiom-skip', file: 'port/AxiomSkip.tla' },
  { name: 'port-lazy-cup', file: 'port/LazyCup.tla' },
  { name: 'port-lazy-param', file: 'port/LazyParam.tla' },
  { name: 'port-lazy-union', file: 'port/LazyUnion.tla' },
  { name: 'port-instance-of-extended-module', file: 'port/MCBase.tla', also: ['port/Base.tla'] },
  { name: 'port-precedence-conflict-prefix-infix', file: 'port/PrecConflict.tla' },
  { name: 'port-precedence-conflict-infix-prefix', file: 'port/PrecConflict2.tla' },
  { name: 'port-step-reference', file: 'port/StepRef.tla' },
  // issue 31: an argument that reads the next state, passed down a chain of definitions, was recomputed at
  // every use (exponential in the depth). The test fails by timing out.
  { name: 'issue31-primed-argument-chain', file: 'Issue31.tla', cfg: 'SPECIFICATION Spec\nPROPERTY PropPrimed\nCHECK_DEADLOCK FALSE\n' },
  // issue 228: while the initial states are enumerated, an argument or LET value that reads the state was
  // computed again at every use (exponential in the depth of a chain; these fail by timing out). Count reads
  // its argument three times: 40 and 45 deep, n = Len(x); z doubles the states (2 * 2 = 4 initial states,
  // each its own successor: 8 generated). Each a(k) uses a(k-1) twice: y = x * 2^40 % 7 = 2 * x % 7, as
  // 2^3 % 7 = 1 (3 initial states, 6 generated).
  { name: 'issue228-init-argument-chain', cfg: INV0, tla: m('ArgChain', 'Naturals, Sequences', `VARIABLES x, n, z
RECURSIVE Count(_)
Count(s) == IF s = <<>> THEN 0 ELSE 1 + Count(SubSeq(s, 2, Len(s)))
Init == x \\in {[i \\in 1..40 |-> i], [i \\in 1..45 |-> i]} /\\ n = Count(x) /\\ z \\in 1..2
Next == UNCHANGED <<x, n, z>>
Inv == n = Len(x)`) },
  { name: 'issue228-init-let-chain', cfg: INV0, tla: m('LetChain', 'Naturals', `VARIABLES x, y
Init == x \\in 1..3 /\\
   LET a0 == x
      ${Array.from({ length: 40 }, (_, k) => `a${k + 1} == (a${k} + a${k}) % 7`).join('\n      ')}
   IN y = a40
Next == UNCHANGED <<x, y>>
Inv == y = (2 * x) % 7`) },
  // ... and such a value must not be kept once the state has changed: `a` is bound before `x` is assigned
  // and read once for each value of `x`, so y = x in each of the 3 initial states (a value kept from x = 1
  // violates Inv); with a LET and filtered sets, x \in {1, 3, 4}, y = x + 1, and z = 2 only when x > 1:
  // 1 + 2 + 2 = 5 initial states
  { name: 'issue228-init-argument-after-assignment', cfg: INV0, tla: m('StaleArg', 'Naturals', `VARIABLES x, y
Op(a) == x \\in 1..3 /\\ y = a
Init == Op(x)
Next == UNCHANGED <<x, y>>
Inv == y = x`) },
  { name: 'issue228-init-let-after-assignment', cfg: INV0, tla: m('StaleLet', 'Naturals', `VARIABLES x, y, z
Init == LET a == x + 1 IN x \\in {v \\in 1..4 : v # 2} /\\ y \\in {w \\in 1..10 : w = a} /\\ z \\in 1..2 /\\ (z = 2 => a > 2)
Next == UNCHANGED <<x, y, z>>
Inv == y = x + 1`) },
  // ... nor one that met an effect or read a register: TLC evaluates it again at every use there, so the
  // second `a` sees the register TLCSet changed (y[3] = y[1] + 5)
  { name: 'issue228-init-let-register', cfg: INV0, tla: m('InitRegister', 'Naturals, TLC', `VARIABLES x, y
Init == x \\in 1..3 /\\ TLCSet(1, 0) /\\ LET a == TLCGet(1) + x IN y = <<a, TLCSet(1, 5), a>>
Next == UNCHANGED <<x, y>>
Inv == y[3] = y[1] + 5`) },
  ...['P1', 'P2', 'P3'].map(p => ({ name: 'step-predicate-' + p, file: 'StepPair.tla', cfg: `SPECIFICATION Spec\nPROPERTY ${p}\nCHECK_DEADLOCK FALSE\n` })),
  { name: 'step-predicate-action-constraint', file: 'StepPair.tla', cfg: 'SPECIFICATION Spec\nACTION_CONSTRAINT C1\nCHECK_DEADLOCK FALSE\n' },
  // labels and subexpression selectors (TLA+ version 2), and three uses that SANY rejects
  { name: 'labels-and-subexpression-selectors', file: 'Labels.tla', also: ['LabelsBase.tla'] },
  // what TLC does not take apart (test/cli.test.ts has the names of the steps)
  { name: 'conjunction-lists-with-one-item', file: 'Bullets.tla' },
  { name: 'actions-of-instances', file: 'Held.tla', cfg: INV0, also: ['HeldInner.tla', 'HeldMid.tla'] },
  { name: 'actions-of-an-instance-as-the-specification', file: 'Held.tla', cfg: 'SPECIFICATION Through\n', also: ['HeldInner.tla', 'HeldMid.tla'] },
  { name: 'actions-of-an-instance-without-a-name', file: 'HeldBare.tla', cfg: INV0, also: ['HeldInner.tla'] },
  { name: 'actions-of-instances-without-with', file: 'HeldSame.tla', cfg: INV0, also: ['HeldInner.tla'] },
  // issue 140: a variable of an instantiated module for which a constant is substituted (a value, a
  // constant of the outer module, or one of the same name) is itself inside the module's ENABLED, WF and SF;
  // ENABLED around the instance's action sees the constant
  ...Object.entries({ value: ['', 'WITH v <- 0, w <- x', ''], 'outer-constant': ['CONSTANT C\n', 'WITH v <- C, w <- 7', 'CONSTANT C = 0\n'], implicit: ['CONSTANTS v, w\n', '', 'CONSTANTS v = 0 w = 7\n'] })
    .flatMap(([k, [decl, w, cc]]) => [['Can', 'INVARIANT'], ['Fair', 'PROPERTY'], ['SFair', 'PROPERTY'], ['FairA', 'PROPERTY'], ['Out', 'INVARIANT']].map(([p, kind]) => ({
      name: `enabled-substituted-${k}-${p.toLowerCase()}`, also: ['EnabledSubst.tla'], cfg: `INIT Init\nNEXT Next\n${kind} P\n${cc}CHECK_DEADLOCK FALSE\n`,
      tla: m('Subst', 'Naturals', `${decl}VARIABLE x\nI == INSTANCE EnabledSubst ${w}\nInit == x = 0\nNext == x < 2 /\\ x' = x + 1\nP == ${p === 'Out' ? '~ENABLED I!Step' : 'I!' + p}`) }))),
  { name: 'enabled-substituted-stuttering', also: ['EnabledSubst.tla'], cfg: 'INIT Init\nNEXT Next\nPROPERTY P\n',
    tla: m('Subst', 'Naturals', 'VARIABLE x\nI == INSTANCE EnabledSubst WITH v <- 0, w <- 0\nInit == x = 0\nNext == UNCHANGED x\nP == I!Fair') },
  // the same through a second instance, which substitutes its own variable, itself replaced by a constant
  ...[['CanJ', 'INVARIANT'], ['FairJ', 'PROPERTY']].map(([p, kind]) => ({ name: `enabled-substituted-nested-${p.toLowerCase()}`, also: ['EnabledSubst.tla', 'EnabledSubstMid.tla'],
    cfg: `INIT Init\nNEXT Next\n${kind} P\nCHECK_DEADLOCK FALSE\n`,
    tla: m('Subst', 'Naturals', `VARIABLE x\nI == INSTANCE EnabledSubstMid WITH a <- 0\nInit == x = 0\nNext == x < 2 /\\ x' = x + 1\nP == I!${p}`) })),
  ...[['label-not-found', 'F == lab:: 1', 'F!other'], ['label-without-bound-identifier', 'F == \\A i \\in {1} : lab:: i = 1', 'F!lab'], ['selector-of-missing-operand', 'F == <<1, 2>>', 'F!3']]
    .map(([n, def, e]) => ({ name: n, cfg: 'INIT Init\nNEXT Next\n', tla: m('T', 'Naturals', `VARIABLE b\n${def}\nInit == b = ${e}\nNext == UNCHANGED b`) })),
  // issue 59: `X <- [M]Def` where the specification reaches the standard module M only through another one
  { name: 'issue59-scoped-override-of-a-module-reached-through-another', cfg: 'CONSTANT Nat <- [Naturals]MyNat\nSPECIFICATION Spec\nCHECK_DEADLOCK FALSE\n',
    tla: m('G', 'Integers', `---- MODULE Base ----\nEXTENDS Integers\nVARIABLES x\nSpec == x = 0 /\\ [][(x \\in Nat /\\ x' = x + 1)]_x\n====\nVARIABLES x\nF == INSTANCE Base\nSpec == F!Spec\nMyNat == 0..1`) },
  // issue 50: a set of records or a product too large to build is an error, not an abort for lack of memory
  // (TLC: exit 10, an assumption that cannot be evaluated), and one with an empty component is empty
  ...[['record-set', '(CHOOSE r \\in [a: 1..1000, b: 1..1000, c: 1..1000] : r.a = 1).a = 1'], ['product', '(CHOOSE t \\in (1..1000) \\X (1..2000000) : t[1] = 1)[1] = 1'], ['empty-component', '\\A r \\in [a: {}, b: 1..1000000000] : r.b >= 1']]
    .map(([n, e]) => ({ name: 'issue50-huge-' + n, cfg: 'INIT Init\nNEXT Next\n', tla: m('T', 'Naturals', `ASSUME ${e}\nVARIABLE x\nInit == x = 0\nNext == x' = x`) })),
  // issue 45: a lazy filtered set whose predicate reads the state through a delayed binding (a LET name, an
  // operator argument, the substitution of an instance) was taken for a constant and kept its first value
  ...Object.entries({
    let: ["C == LET x == n IN {p \\in {0} \\X (1..2) : p[2] <= x}", 'Cardinality({p \\in C : TRUE}) = n'],
    'let-direct': ["C == LET x == n IN {p \\in {0} \\X (1..2) : p[2] <= x}", 'Cardinality(C) = n'],
    argument: ["F(x) == {p \\in {0} \\X (1..2) : p[2] <= x}\nC == F(n)", 'Cardinality({p \\in C : TRUE}) = n'],
    'function-argument': ["G(f) == {p \\in (DOMAIN f) \\X (1..2) : p[2] <= f[0]}\nC == G([y \\in {0} |-> n])", 'Cardinality({p \\in C : TRUE}) = n'],
    instance: ["---- MODULE Inner ----\nEXTENDS Naturals\nCONSTANT K\nC == {p \\in {0} \\X (1..2) : p[2] <= K}\n====\nI == INSTANCE Inner WITH K <- n\nC == I!C", 'Cardinality({p \\in C : TRUE}) = n'],
    'primed-argument': ["F(x) == {p \\in {0} \\X (1..2) : p[2] <= x}\nK(S) == Card(S') = Card(S) + 1", "[][K(F(n))]_n"],
  }).map(([n, [defs, inv]]) => ({ name: 'issue45-filter-reads-state-through-' + n, cfg: `INIT Init\nNEXT Next\n${inv.startsWith('[]') ? 'PROPERTY' : 'INVARIANT'} Inv\nCHECK_DEADLOCK FALSE\n`,
    tla: m('T', 'Naturals, FiniteSets', `VARIABLE n\nCard(S) == Cardinality({p \\in S : TRUE})\n${defs}\nInit == n = 0\nNext == n < 2 /\\ n' = n + 1\nInv == ${inv}`) })),
  { name: 'issue45-filter-in-a-guard', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Naturals, FiniteSets', "VARIABLES n, k\nC == LET x == n IN {p \\in {0} \\X (1..2) : p[2] <= x}\nInit == n = 0 /\\ k = 0\nInc == n < 2 /\\ n' = n + 1 /\\ UNCHANGED k\nUse == Cardinality({p \\in C : TRUE}) > k /\\ k' = k + 1 /\\ UNCHANGED n\nNext == Inc \\/ Use") },
  { name: 'issue45-filter-assigned-to-a-variable', cfg: INV, tla: m('T', 'Naturals, FiniteSets', "VARIABLES n, y\nF(x) == {p \\in {0} \\X (1..2) : p[2] <= x}\nInit == n = 0 /\\ y = F(n)\nNext == n < 2 /\\ n' = n + 1 /\\ y' = F(n')\nInv == Cardinality(y) = n") },
  // issue 58: an initial state is checked as soon as it is found, as in TLC: a violation comes before a
  // later state that cannot be computed, and an invariant sees what Init had done when the state was found
  ...[['violation-before-a-failing-state', 'Integers', 'x \\in {1, 2} /\\ (10 \\div (2 - x)) >= 0', 'x # 1'], ['invariant-reads-what-init-set', 'Integers, TLC', 'x \\in 1..3 /\\ TLCSet(1, x)', 'TLCGet(1) = x'], ['invariant-fails-on-the-first', 'Integers, TLC', 'x \\in 1..3 /\\ TLCSet(1, x)', 'TLCGet(1) = 3']]
    .map(([n, ext, init, inv]) => ({ name: 'issue58-initial-state-' + n, cfg: INV, tla: m('T', ext, `VARIABLE x\nInit == ${init}\nNext == UNCHANGED x\nInv == ${inv}`) })),
  // two values that had one fingerprint (`value::term`): the second state was dropped, with its violation
  ...[['sets', '{121, 137}', '{32, 222}'], ['tuples', '<<23, 33, 17, 29>>', '<<40, 19, 37, 10>>'], ['flags', '[i \\in 1..49 |-> i \\in {11, 12, 31, 38, 43}]', '[i \\in 1..49 |-> i \\in {27, 42, 47, 48, 49}]']]
    .map(([n, a, b]) => ({ name: 'fingerprint-of-' + n, cfg: INV, tla: m('T', 'Naturals', `VARIABLE x\nInit == x = ${a}\nNext == x' = ${b}\nInv == x # ${b}`) })),
  // SYMMETRY (symmetry.rs): which states are symmetric, whatever holds the model values ...
  ...[
    ['graphs', 'Permutations(P)', '{}', "x' = x \\cup {<<p, q>>} /\\ y' = y"],
    ['two-variables', 'Permutations(P)', '[r \\in P |-> Nil]', "x' = [x EXCEPT ![p] = q] /\\ y' = y \\cup {p}"],
    ['nested', 'Permutations(P)', '<<>>', "Len(x) < 3 /\\ x' = Append(x, [to |-> {p, q} :> 1..2, by |-> p]) /\\ y' = y"],
    ['generated-group', '{a :> a, a :> b @@ b :> c @@ c :> a}', '{}', "x' = x \\cup {<<p, q>>} /\\ y' = y"],
    ['not-one-to-one', '{a :> a, b :> a}', '{}', "x' = x \\cup {<<p, q>>} /\\ y' = y"],
    ['set-spelled-two-ways', 'Permutations(P)', '{}', "(x' = SUBSET {p} \\/ x' = {{}, {p}}) /\\ y' = <<q, 0, 0>>"],
    // ... and TLC's error for two images that it cannot compare, but not for values of two kinds that it
    // never compares
    ['mixed-values', 'Permutations(P)', '[r \\in P |-> 0]', "x' = [x EXCEPT ![p] = \"s\"] /\\ y' = y"],
    ['mixed-elements', 'Permutations(P)', '{}', "p # q /\\ x' = {<<p, 1>>, <<q, \"s\">>} /\\ y' = y"],
    ['mixed-fields', 'Permutations(P)', '[r \\in P |-> [f |-> {0}]]', "x' = [x EXCEPT ![p].f = {TRUE}] /\\ y' = y"],
    ['mixed-keys', 'Permutations(P)', '[r \\in P |-> <<0>>]', "x' = [x EXCEPT ![p] = [f |-> 0]] /\\ y' = y"],
    ['mixed-behind-a-tag', 'Permutations(P)', '[r \\in P |-> <<0, 0>>]', "x' = [x EXCEPT ![p] = <<1, {q}>>] /\\ y' = y"],
    ['mixed-after-a-placeholder', 'Permutations(P)', '"none"', "y' = y \\cup {<<p, q>>} /\\ x' = [r \\in P |-> IF r = p /\\ y' = P \\X P THEN \"s\" ELSE 0]"],
    // (a VIEW sees TLC's least image, which the variable it hides has a say in)
    ['with-a-view', 'Permutations(P)', '{}', "x' = {q} /\\ y' = y \\cup {<<p, q>>}", 'VIEW View\n'],
  ].map(([n, sym, init, next, more = '']) => ({
    name: 'symmetry-' + n,
    cfg: 'INIT Init\nNEXT Next\nSYMMETRY Sym\nCHECK_DEADLOCK FALSE\nCONSTANTS a = a b = b c = c Nil = Nil\n' + more,
    tla: m('T', 'Naturals, Sequences, TLC', `CONSTANTS a, b, c, Nil\nVARIABLES x, y\nP == {a, b, c}\nPerms == ${sym}\nSym == Perms\nView == y\nInit == x = ${init} /\\ y = {}\nNext == \\E p, q \\in P : ${next}`),
  })),
  // issue 61: TLCFP gave 0 for every value, so an invariant comparing fingerprints never failed
  { name: 'issue61-tlcfp-distinguishes-values', cfg: INV, tla: m('T', 'Naturals, TLC, TLCExt', "VARIABLE x\nInit == x = 0\nNext == x < 2 /\\ x' = x + 1\nInv == TLCFP(x) = TLCFP(0) /\\ TLCFP(<<x, 1>>) = TLCFP([i \\in 1..2 |-> IF i = 1 THEN x ELSE 1]) /\\ TLCFP(0..x) = TLCFP({i \\in {0, 1, 2} : i <= x})") },
  // issue 49: the k-subsets of a finite set are a finite set, also when there are too many to enumerate;
  // two SUBSETs are equal when their bases are
  { name: 'issue49-large-ksubset-is-finite', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Naturals, FiniteSets, FiniteSetsExt', "ASSUME IsFiniteSet(kSubset(10, 1..30)) /\\ Cardinality(kSubset(10, 1..30)) = 30045015\nASSUME SUBSET (1..30) = SUBSET (1..30) /\\ SUBSET (1..30) # SUBSET (1..31)\nVARIABLE x\nInit == x = 0\nNext == x' = x") },
  // issue 60: Trace is the behaviour by which the search first reached the state: in an invariant and in an
  // action that of the state, in a constraint and under a prime that of the state being expanded and then
  // the successor. Each case holds, or stops where it does, only with those values.
  ...Object.entries({
    'in-an-invariant': ['INVARIANT Inv', "Inv == /\\ Trace[Len(Trace)] = [x |-> x, y |-> y] /\\ Trace[1].x \\in {0, 1} /\\ Trace[1].y = \"a\"\n       /\\ \\A i \\in 1..(Len(Trace) - 1) : Step(Trace[i], Trace[i + 1])\n       /\\ (x = 4 => Trace = <<[x |-> 0, y |-> \"a\"], [x |-> 2, y |-> \"b\"], [x |-> 4, y |-> \"b\"]>>)"],
    'ends-the-search': ['INVARIANT Inv', 'Inv == Len(Trace) < 3'],
    'in-a-constraint': ['CONSTRAINT Con\nINVARIANT Inv', "Con == Len(Trace) <= 2 /\\ Trace[Len(Trace)] = [x |-> x, y |-> y]\nInv == x <= 4"],
    'in-an-action-constraint': ['ACTION_CONSTRAINT Con', "Con == Len(Trace) < 2 /\\ Trace' = Append(Trace, [x |-> x', y |-> y'])"],
    'in-an-action-property': ['PROPERTY Prop', "Prop == [][Trace[Len(Trace)] = [x |-> x, y |-> y] /\\ (x = 2 /\\ y = \"a\" /\\ x' = 4 => Trace = <<[x |-> 1, y |-> \"a\"], [x |-> 2, y |-> \"a\"]>>)]_<<x, y>>"],
    'with-a-view': ['VIEW View\nINVARIANT Inv', "View == x\nInv == Trace[Len(Trace)] = [x |-> x, y |-> y] /\\ (x = 4 => Len(Trace) = 3 /\\ Trace[2].x = 2)"],
    'in-a-temporal-property': ['PROPERTY Live', 'Live == <>[](Len(Trace) < 3)'],
  }).map(([n, [cfg, defs]]) => ({ name: 'issue60-trace-' + n, cfg: `${n === 'in-a-temporal-property' ? 'SPECIFICATION Spec' : 'INIT Init\nNEXT Next'}\n${cfg}\nCHECK_DEADLOCK FALSE\n`,
    tla: m('T', 'Naturals, Sequences, TLCExt', `VARIABLES x, y\nInit == x \\in {0, 1} /\\ y = "a"\nNext == \\/ x < 3 /\\ x' = x + 1 /\\ y' = y\n        \\/ x < 3 /\\ x' = x + 2 /\\ y' = "b"\nStep(s, t) == \\/ t.x = s.x + 1 /\\ t.y = s.y\n              \\/ t.x = s.x + 2 /\\ t.y = "b"\nSpec == Init /\\ [][Next]_<<x, y>>\n${defs}`) })),
  { name: 'issue60-trace-in-an-action', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Naturals, Sequences, TLCExt', "VARIABLE x\nInit == x \\in {0, 5} /\\ Trace = <<[x |-> x]>>\nNext == Len(Trace) < 3 /\\ x' = x + 1 /\\ Trace' = Append(Trace, [x |-> x'])") },
  // ... and over a thousand states: a state that carries its own history has one behaviour, which Trace must be
  ...[['', 'INVARIANT Inv'], ['-in-a-constraint', 'CONSTRAINT Con'], ['-under-a-prime', 'ACTION_CONSTRAINT Step']].map(([n, cfg]) => ({ name: 'issue60-trace-is-the-history' + n, cfg: `INIT Init\nNEXT Next\n${cfg}\nCHECK_DEADLOCK FALSE\n`,
    tla: m('T', 'Naturals, Sequences, TLCExt', `VARIABLES x, h\nXs(t) == [i \\in 1..Len(t) |-> t[i].x]\nInit == x \\in 0..2 /\\ h = <<x>>\nNext == Len(h) < 6 ${n ? '' : '/\\ Xs(Trace) = h '}/\\ \\E d \\in 1..3 : x' = (x * 3 + d) % 17 /\\ h' = Append(h, x')\nInv == Xs(Trace) = h /\\ Trace[Len(Trace)] = [x |-> x, h |-> h]\nCon == Xs(Trace) = h\nStep == Xs(Trace') = h'`) })),
  // ... and CounterExample is the empty graph wherever it is not a postcondition after a violation
  { name: 'issue60-counterexample-during-the-search', cfg: INV, tla: m('T', 'Naturals, TLCExt', "VARIABLE x\nInit == x = 0\nNext == x < 2 /\\ x' = x + 1\nInv == CounterExample = [state |-> {}, action |-> {}]") },
  // issue 49, the rest: SUBSET of more than 20 elements and a kSubset too large to enumerate are walked, not
  // built, by a quantifier, CHOOSE, an assignment and a filter, in TLC's order (by size, then by position)
  ...Object.entries({
    'choose-and-quantify-over-subset': "ASSUME Cardinality(CHOOSE E \\in SUBSET ((1..6) \\X (1..6)) : Cardinality(E) = 2 /\\ \\A e \\in E : e[1] # e[2]) = 2\nASSUME (CHOOSE s \\in SUBSET (1..30) : Cardinality(s) = 3 /\\ 30 \\in s) = {1, 2, 30}\nASSUME (\\E s \\in SUBSET (1..30) : Cardinality(s) = 2) /\\ ~(\\A s \\in SUBSET (1..30) : Cardinality(s) > 0)",
    'choose-and-quantify-over-ksubset': "ASSUME Cardinality(CHOOSE s \\in kSubset(10, 1..30) : 1 \\in s) = 10 /\\ (CHOOSE s \\in kSubset(10, 1..30) : 5 \\notin s) = (1..11) \\ {5}\nASSUME (\\E s \\in kSubset(10, 1..30) : 1 \\in s) /\\ (\\A s \\in kSubset(9, 1..22) : Cardinality(s) = 9)",
    // the first bound variable varies fastest, whichever of the sets is walked
    'several-bounds': "ASSUME (\\E i \\in 1..2, t \\in kSubset(10, 1..30) : i = 2 /\\ 12 \\in t) /\\ (\\E t \\in kSubset(10, 1..30), i \\in 1..2 : i = 1 /\\ 12 \\in t)\nASSUME \\E s \\in SUBSET (1..30), t \\in kSubset(10, 1..30) : s = {30} /\\ t = 1..10\nASSUME \\E s, t \\in kSubset(9, 1..22) : s = 1..9 /\\ t = (1..8) \\cup {10}",
    'filter-of-subsets': "F == {s \\in SUBSET (1..21) : Cardinality(s) = 2}\nASSUME Cardinality(F) = 210 /\\ (CHOOSE s \\in F : 5 \\in s) = {1, 5}\nASSUME {t \\in kSubset(9, 1..22) : 1..8 \\subseteq t} = {(1..8) \\cup {i} : i \\in 9..22}",
    'random-element': "ASSUME Cardinality(RandomElement(kSubset(5, 1..50))) = 5 /\\ RandomElement(kSubset(5, 1..50)) \\subseteq 1..50\nASSUME RandomElement(SUBSET (1..22)) \\subseteq 1..22",
    // what answered without the elements still does: a function over a filter of such a set is applied and
    // changed without its domain being enumerated, a definition whose value is such a filter is only asked
    // about membership, an intersection enumerates its other side
    'function-over-a-filter': "f == [s \\in {t \\in kSubset(10, 1..30) : 1 \\in t} |-> Cardinality(s)]\ng == [s \\in {t \\in SUBSET (1..30) : Cardinality(t) = 2} |-> Cardinality(s)]\nASSUME f[1..10] = 10 /\\ [f EXCEPT ![1..10] = 3][1..10] = 3 /\\ g[{1, 2}] = 2 /\\ [g EXCEPT ![{1, 2}] = 3][{1, 3}] = 2\nASSUME LET Good == {a \\in {b \\in SUBSET (1..30) : Cardinality(b) = 2} : 1 \\in a} IN {1, 2} \\in Good /\\ {2, 3} \\notin Good\nASSUME Cardinality({s \\in kSubset(10, 1..30) : 1 \\in s} \\cap {1..10, 2..11}) = 1",
    // what TLC refuses: a kSubset of more than 2^31 - 1 subsets, a set kept of more than a million elements
    'ksubset-with-too-many-subsets': "ASSUME \\E s \\in kSubset(15, 1..40) : 1 \\in s",
    'filter-that-keeps-too-many': "ASSUME \\E t \\in {s \\in kSubset(5, 1..50) : 1 \\notin s} : 2 \\in t",
    'random-element-of-too-many': "ASSUME RandomElement(SUBSET (1..31)) \\subseteq 1..31",
  }).map(([n, assumes]) => ({ name: 'issue49-' + n, cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Naturals, FiniteSets, FiniteSetsExt, TLC', `${assumes}\nVARIABLE x\nInit == x = 0\nNext == x' = x`) })),
  { name: 'issue49-states-from-a-subset', cfg: INV, tla: m('T', 'Naturals, FiniteSets', "VARIABLES x, y\nInit == x \\in SUBSET (1..21) /\\ Cardinality(x) <= 1 /\\ y = 0\nNext == /\\ y = 0 /\\ Cardinality(x) = 0\n        /\\ x' \\in SUBSET (1..21) /\\ Cardinality(x') = 2 /\\ (21 \\in x' \\/ 1 \\in x')\n        /\\ y' = 1\nInv == ~(y = 1 /\\ x = {2, 21})") },
  { name: 'issue49-states-through-a-filter-and-a-ksubset', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Naturals, FiniteSets, FiniteSetsExt', "VARIABLES x, y\nOne(i) == (1..8) \\cup {i}\nInit == x \\in {s \\in kSubset(9, 1..22) : 1..8 \\subseteq s} /\\ y = 0\nNext == \\/ y = 0 /\\ x = One(9) /\\ x' \\subseteq (1..21) /\\ Cardinality(x') = 20 /\\ y' = 1\n        \\/ y = 0 /\\ x = One(10) /\\ x' \\in kSubset(9, 1..22) /\\ (\\A i \\in x' : i > 12) /\\ y' = 2\n        \\/ y = 0 /\\ x = One(11) /\\ (\\E s \\in kSubset(9, 1..22) : 14..21 \\subseteq s /\\ x' = s) /\\ y' = 3\n        \\/ y = 0 /\\ x = One(12) /\\ (\\E s \\in {t \\in kSubset(9, 1..22) : 15..22 \\subseteq t} : x' = s) /\\ y' = 4\n        \\/ y = 0 /\\ x = One(13) /\\ x' \\in {t \\in kSubset(5, 1..50) : 1 \\notin t} /\\ (\\A i \\in x' : i > 44) /\\ y' = 5") },
  // compiled code walks too: CHOOSE and quantifiers that stop early over 2^30 subsets, and over 2^21 an \\E in
  // an action and quantifiers that go through all of them
  { name: 'issue49-compiled-code-walks', cfg: INV, tla: m('T', 'Naturals, FiniteSets', "VARIABLE x\nS == SUBSET (1..30)\nT == SUBSET (1..21)\nInit == x = 1\nNext == \\/ x = 1 /\\ \\E s \\in T : Cardinality(s) = 1 /\\ s \\subseteq {2, 3} /\\ x' \\in s\n        \\/ x > 1 /\\ x < 5 /\\ x' = x + 2\nInv == /\\ (CHOOSE s \\in S : x \\in s /\\ 30 \\in s) = {x, 30}\n       /\\ ~(\\A s \\in S : x + 24 \\notin s)\n       /\\ \\E s \\in S : s = {x, x + 1}\n       /\\ x = 1 => /\\ \\A s \\in T : x \\in s => s # {}\n                   /\\ ~(\\E s \\in T : Cardinality(s) = 22)") },
  { name: 'issue49-function-over-a-filter-in-a-step', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Naturals, FiniteSets, FiniteSetsExt', "VARIABLES x, r\nOf(n) == [s \\in {t \\in kSubset(10, 1..30) : n + 1 \\in t} |-> Cardinality(s)]\nInit == x = 0 /\\ r = [f |-> 0]\nNext == /\\ x < 2\n        /\\ x' = x + Of(x)[1..10] - 9\n        /\\ r' = [f |-> [Of(x) EXCEPT ![1..10] = x][1..10] + [a |-> Of(x)].a[(1..9) \\cup {30}]]") },
  // issue 60: after a run without a violation, CounterExample is the empty graph and its trace is empty
  { name: 'issue60-counterexample-of-a-clean-run', cfg: 'INIT Init\nNEXT Next\nPOSTCONDITION Post\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Naturals, TLC, TLCExt', "VARIABLE x\nInit == x = 0\nNext == x < 2 /\\ x' = x + 1\nPost == CounterExample = [action |-> {}, state |-> {}] /\\ ToTrace(CounterExample) = <<>>") },
  // recursive operators are compiled as functions, and a function handed to one is applied point by point:
  // the values, the cells the step cache notes, and the errors are those of the tree-walker and of TLC
  { name: 'recursive-operators', file: 'Recursive.tla' },
  { name: 'recursive-operator-reads-in-the-step-cache', file: 'RecursiveCache.tla' },
  // the second of two mutually recursive operators was taken not to use a constant that the first does,
  // here one that stands for a variable, and Has for a constant
  { name: 'mutual-recursion-substituted', cfg: INV, also: ['Mutual.tla'], tla: m('MutualOuter', 'Naturals', `VARIABLES x, y
I == INSTANCE Mutual WITH K <- x
First == I!A(1)
Has == {t \\in SUBSET (0..3) : I!B(1) \\in t}
Init == x = 0 /\\ y = 0
Next == (x < 3 /\\ First >= 0 /\\ x' = x + 1 /\\ y' = y) \\/ ({2} \\in Has /\\ y' = 1 /\\ x' = x)
Inv == y = 0`) },
  // issue 268: what an INSTANCE substitutes for a constant did not count towards the level of an operator of
  // the instance used inside a LET, nor of one that reaches an operator the configuration replaces, and Has
  // was taken for a constant. `I!Op` itself keeps its body, as in TLC.
  { name: 'let-instance-substituted', cfg: INV, also: ['Issue268Lib.tla'], tla: m('LetInst', 'Naturals', `VARIABLES x, y
V == LET I == INSTANCE Issue268Lib WITH K <- x IN I!Other
Has == {t \\in SUBSET (0..3) : V \\in t}
Init == x = 0 /\\ y = 0
Next == (x < 3 /\\ x' = x + 1 /\\ y' = y) \\/ ({2} \\in Has /\\ y' = 1 /\\ x' = x)
Inv == y = 0`) },
  { name: 'instance-reaches-replaced-operator', cfg: INV + 'CONSTANTS K = 0 Op <- Other\n', also: ['Issue268Lib.tla'], tla: m('Override', 'Naturals, Issue268Lib', `VARIABLES x, y
I == INSTANCE Issue268Lib WITH K <- x
Has == {t \\in SUBSET (0..3) : I!F \\in t}
Init == x = 0 /\\ y = 0
Next == (x < 3 /\\ x' = x + 1 /\\ y' = y) \\/ ({2} \\in Has /\\ y' = 1 /\\ x' = x)
Inv == y = 0`) },
  { name: 'instance-of-replaced-operator-keeps-body', cfg: INV + 'CONSTANTS K = 0 Op <- Other\n', also: ['Issue268Lib.tla'], tla: m('OverrideOwn', 'Naturals, Issue268Lib', `VARIABLES x, y
I == INSTANCE Issue268Lib WITH K <- x
Has == {t \\in SUBSET (0..3) : I!Op \\in t}
Init == x = 0 /\\ y = 0
Next == (x < 3 /\\ x' = x + 1 /\\ y' = y) \\/ ({2} \\in Has /\\ y' = 1 /\\ x' = x)
Inv == y = 0`) },
  // a recursive operator that takes the elements of a set one at a time runs as a loop: the values, the order
  // of the elements and the errors are those of the recursion
  { name: 'recursive-operators-over-a-set', file: 'SetFold.tla' },
  // the item is `f[x]` with `f` a parameter: the loop reads the function once and applies it to each element
  { name: 'recursive-operators-over-a-set-of-arguments', cfg: 'SPECIFICATION Spec\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n', file: 'SetFoldMap.tla' },
  ...Object.entries({
    'function-in-the-state-outside-its-domain': 'Sum(v, 1..x) >= 0',
    'function-in-the-state-outside-its-domain-call-on-the-left': 'SumL(v, 1..x) >= 0',
    'not-a-function': 'Sum(IF x = 2 THEN 7 ELSE v, 1..x) >= 0',
    'overflow': 'Sum([i \\in 1..2 |-> 1073741824], 1..x) >= 0',
  }).map(([n, inv]) => ({ name: 'recursive-operator-over-a-set-of-arguments-error-' + n, cfg: INV, tla: m('T', 'Integers, Sequences', `VARIABLES x, v
RECURSIVE Sum(_, _), SumL(_, _)
Sum(g, S) == IF S = {} THEN 0 ELSE LET e == CHOOSE e \\in S : TRUE IN g[e] + Sum(g, S \\ {e})
SumL(g, S) == IF S = {} THEN 0 ELSE LET e == CHOOSE e \\in S : TRUE IN SumL(g, S \\ {e}) + g[e]
Inv == ${inv}
Init == x = 0 /\\ v = <<1, 2>>
Next == x < 3 /\\ x' = x + 1 /\\ v' = v`) })),
  ...Object.entries({
    'outside-the-domain': 'Sum(f, 0..x) >= 0',
    'not-a-set': 'x < 2 \\/ Count(IF x = 2 THEN <<1>> ELSE {}) = 0',
    'overflow': 'Prod(1..x) > 0',
    'element-of-another-kind': 'Alt(IF x = 2 THEN {"a"} ELSE {x}) < 5',
    // the call on the left: the operator fails on the last element, which is the first it is applied to
    'step-with-the-call-on-the-left': 'Len(Left(IF x = 2 THEN {1, 2} ELSE {<<x>>})) > 0',
  }).map(([n, inv]) => ({ name: 'recursive-operator-over-a-set-error-' + n, cfg: INV, tla: m('T', 'Integers, Sequences', `VARIABLE x
RECURSIVE Sum(_, _), Count(_), Prod(_), Alt(_), Left(_)
Sum(g, S) == IF S = {} THEN 0 ELSE LET e == CHOOSE e \\in S : TRUE IN g[e] + Sum(g, S \\ {e})
Count(S) == IF S = {} THEN 0 ELSE LET e == CHOOSE e \\in S : TRUE IN 1 + Count(S \\ {e})
Prod(S) == IF S = {} THEN 1 ELSE LET e == CHOOSE e \\in S : TRUE IN (e * 100000) * Prod(S \\ {e})
Alt(S) == IF S = {} THEN 0 ELSE LET e == CHOOSE e \\in S : TRUE IN e - Alt(S \\ {e})
Left(S) == IF S = {} THEN <<>> ELSE LET e == CHOOSE e \\in S : TRUE IN Left(S \\ {e}) \\o e
f[i \\in 0..2] == i + x
Inv == ${inv}
Init == x = 0
Next == x < 3 /\\ x' = x + 1`) })),
  ...Object.entries({
    'outside-the-domain': 'f[i \\in 0..2] == i + x\nRECURSIVE S(_, _)\nS(g, k) == IF k = 0 THEN g[0] ELSE g[k] + S(g, k - 1)\nInv == S(f, x) >= 0',
    'wrong-number-of-arguments': 'f[i \\in 0..5, j \\in 0..1] == i + x\nAp(g, k) == g[k, 0]\nAp1(g, k) == g[k]\nInv == Ap(f, x) >= 0 /\\ (x < 2 \\/ Ap1(f, x) >= 0)',
    'not-a-boolean': 'RECURSIVE B(_)\nB(k) == IF k = 0 THEN 7 ELSE B(k - 1)\nInv == x < 2 \\/ B(x)',
  }).map(([n, defs]) => ({ name: 'recursive-operator-error-' + n, cfg: INV, tla: m('T', 'Naturals', `VARIABLE x\n${defs}\nInit == x = 0\nNext == x < 3 /\\ x' = x + 1`) })),  // a function left unevaluated for `f[1]` is not the value of `f` anywhere else, and one that reads the next
  // state is not kept from one next state to another
  { name: 'function-parameter-applied-and-used-whole', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Naturals', "VARIABLES x, y, z\nF[i \\in {1, 2}] == x + i\nRECURSIVE R(_, _)\nR(f, k) == IF k = 0 THEN (IF f[1] > 0 THEN f ELSE <<>>) ELSE R(f, k - 1)\nOp(f) == f[1] > 0 /\\ y' = f\nInit == x = 0 /\\ y = <<>> /\\ z = <<>>\nNext == Op(F) /\\ z' = R(F, 2) /\\ x' = (x + 1) % 3") },
  { name: 'function-of-the-next-state-as-an-argument', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Naturals', "VARIABLES x, y\nF[i \\in {1, 2}] == x' + i\nOp(a) == \\E v \\in {1, 2} : x' = v /\\ a > 2 /\\ y' = a\nInit == x = 0 /\\ y = 0\nNext == Op(F[1])") },
  // issue 43: an invariant found true is not evaluated again inside a later one that names it
  // (`Small == TypeOK /\ ...` after TypeOK). The result is that of evaluating both: the later one fails
  // where the earlier holds; the earlier one fails, in either order; named inside a quantifier, under a
  // negation, in the next state (which is another state), listed twice; in a step and in an initial state
  ...Object.entries({ 'later-fails': 'TypeOK Small', 'includer-first': 'Small TypeOK', 'earlier-fails': 'Tight TightSmall', 'earlier-fails-inside': 'TightSmall Tight', 'in-a-quantifier': 'TypeOK Small Nested',
    'listed-twice': 'TypeOK TypeOK Small', negated: 'Tight NotTight', holds: 'TypeOK Loose', 'in-the-next-state': 'TypeOK Step' })
    .map(([n, invs]) => ({ name: 'issue43-invariant-in-invariant-' + n, cfg: INVS(invs), tla: m('T', 'Naturals', SHARED) })),
  ...[['fails', 'TypeOK Inv'], ['holds', 'TypeOK Fine']].map(([n, invs]) => ({ name: 'issue43-invariant-in-invariant-initial-state-' + n, cfg: INVS(invs),
    tla: m('T', 'Naturals', "VARIABLES x, y\nTypeOK == x \\in 0..9 /\\ y \\in 0..9\nInv == TypeOK /\\ x + y < 18\nFine == TypeOK /\\ x + y < 19\nInit == TypeOK\nNext == UNCHANGED <<x, y>>") })),
  // ... and where the search skips an invariant it knows to hold (a step that changes nothing its conjuncts
  // read, or values seen before), a later one that names it still takes it for true
  ...[['holds', 'ZW'], ['fails', 'ZWbad']].map(([n, last]) => ({ name: 'issue43-invariant-in-invariant-known-to-hold-' + n, cfg: INVS('TypeOK XY ' + last),
    tla: m('T', 'Naturals', "VARIABLES x, y, z, w\nTypeOK == x \\in 0..3 /\\ y \\in 0..3 /\\ z \\in 0..6 /\\ w \\in 0..2\nXY == TypeOK /\\ x + y < 7\nZW == XY /\\ TypeOK /\\ z + w < 9\nZWbad == XY /\\ TypeOK /\\ z + w < 7\nInit == x = 0 /\\ y = 0 /\\ z = 0 /\\ w = 0\n"
      + "Next == \\/ x < 3 /\\ x' = x + 1 /\\ UNCHANGED <<y, z, w>>\n        \\/ y < 3 /\\ y' = y + 1 /\\ UNCHANGED <<x, z, w>>\n        \\/ z < 6 /\\ z' = z + 1 /\\ UNCHANGED <<x, y, w>>\n        \\/ z = 6 /\\ w < 2 /\\ w' = w + 1 /\\ UNCHANGED <<x, y, z>>") })),
  // ... and an invariant that holds under the substitution of an instance says nothing about the same
  // definition outside the instance
  { name: 'issue43-invariant-of-an-instance-is-another-invariant', file: 'Issue43.tla', also: ['Issue43Base.tla'], cfg: 'SPECIFICATION Spec\nPROPERTIES IProp RootProp\nCHECK_DEADLOCK FALSE\n' },
  // issue 41: compiled code looks for a field first where it was in the record read at that place before;
  // here one place reads records that have the field first, second and third
  ...[['holds', 9], ['fails', 8]].map(([n, k]) => ({ name: 'issue41-field-at-different-places-' + n, cfg: INV,
    tla: m('T', 'Naturals', `VARIABLE s\nRecs == {[a |-> 0, b |-> 0, v |-> 3], [a |-> 0, v |-> 2], [v |-> 1], [v |-> 4, z |-> 0]}\nInit == s = [v |-> 1]\nNext == s.v < 5 /\\ s' \\in Recs\nInv == s.v + s.v < ${k}`) })),
  // issue 52: GraphViz!DotDiGraph was the TRUE of its TLA+ definition. The strings are TLC's with -fp 0 (see the module)
  { name: 'issue52-dot-digraph', file: 'Issue52.tla' },
  // issue 53: the CBOR module, bytes and values as TLC gives them, through a file too; and input TLC refuses
  { name: 'issue53-cbor', file: 'Issue53.tla' },
  ...[['truncated-input', 'FromCBOR(<<130, 1>>) = <<1>>'], ['unknown-model-value', 'FromCBOR(<<216, 39, 97, 113>>) = 1'], ['duplicate-set-element', 'FromCBOR(<<217, 1, 2, 130, 1, 24, 1>>) = {1}'],
    ['float', 'FromCBOR(<<249, 0, 0>>) = 0'], ['infinite-set', 'ToCBOR(Nat) = <<>>'], ['missing-file', 'CBORDeserialize("no-such-file.cbor") = 0']]
    .map(([n, e]) => ({ name: 'issue53-cbor-' + n, cfg: '', tla: m('T', 'Naturals, CBOR', 'ASSUME ' + e) })),
  // an invariant on a new state that was computed from values, not taken from the step cache: its strings and
  // tuples get their ids before the memo of the invariant's conjuncts is asked; an interval never has an id
  ...Object.entries({
    holds: [LOG, '~(phase = "late" /\\ log = <<"idle", 3>> /\\ n = 5)'],
    violated: [LOG, '~(phase = "idle" /\\ log = <<"idle", 2>> /\\ n = 3)'],
    interval: ["VARIABLES phase, n, s\nInit == phase = \"a\" /\\ n = 0 /\\ s = 0..0\nUp == n < 4 /\\ n' = n + 1 /\\ s' = 0..n' /\\ phase' = (IF phase = \"a\" THEN \"b\" ELSE \"a\")\nFlip == phase' = (IF phase = \"a\" THEN \"b\" ELSE \"a\") /\\ UNCHANGED <<n, s>>\nNext == Up \\/ Flip", '~(phase = "a" /\\ s = 0..3)'],
  }).map(([n, [spec, inv]]) => ({ name: 'invariant-of-a-state-found-on-values-' + n, cfg: INV, tla: m('T', 'Naturals', `${spec}\nInv == phase \\in {"idle", "busy", "late", "a", "b"} /\\ ${inv} /\\ (phase = "late" => n = 4)`) })),
  // a CONSTRAINT is compiled like an invariant: it prunes initial states and successors alike, a state outside
  // it is counted as generated only, and one it cannot be evaluated in is an error with the tree-walker's words
  ...Object.entries({
    prunes: ['Len(q) <= 2 /\\ n # 1', 'Len(q) <= 3'],
    'of-a-definition-with-a-quantifier': ['Bounded', '\\A i \\in DOMAIN q : q[i] <= n + 1'],
    'cannot-be-evaluated': ['(6 \\div (3 - Len(q))) > 0', 'TRUE'],
    'reads-the-level': ['TLCGet("level") < 4 /\\ Len(q) <= 2', 'Len(q) <= 3'],
  }).map(([n, [con, inv]]) => ({ name: 'constraint-' + n, cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Con\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n',
    tla: m('T', 'Integers, Sequences, TLC', `VARIABLES q, n\nBounded == Len(q) <= 2 /\\ \\A i \\in DOMAIN q : q[i] < 2\nInit == q = <<>> /\\ n \\in 0..2\nPut == \\E v \\in 0..2 : q' = Append(q, v) /\\ UNCHANGED n\nGet == q # <<>> /\\ q' = Tail(q) /\\ n' = Head(q)\nNext == Put \\/ Get\nCon == ${con}\nInv == ${inv}`) })),
  // the strings a refinement mapping makes are in the order the property evaluates it in
  ...['ToString', 'Concat', 'Tail', 'SubSeq', 'Front', 'Instance'].map((op) => ({
    name: `string-order-mapping-${op.toLowerCase()}`, file: 'MadeInOrder.tla', also: ['MadeInOrderLib.tla'], cfg: `${INV}PROPERTY Refines\nCONSTANTS Make <- By${op} Cut <- Other\n` })),
  // the order of strings: TLC has seen those that are tokens of a module it read (its standard modules too,
  // and _TLCTrace always) before the others, and CHOOSE takes the first; the number of states says which
  ...[['a-standard-module', 'Naturals, Sequences', '"zz", "seq", "val", "b", "a"'], ['no-module-named', 'Naturals', '"zz", "level", "out", "d", "e"'],
    ['its-own-tokens', 'Naturals', '"zz", "Next", "0", "x", "L"'], ['bags', 'Naturals, Bags', '"zz", "elt", "B1", "d", "f"']]
    .map(([n, ext, strs]) => ({ name: 'string-order-' + n, cfg: 'INIT Init\nNEXT Next\n', tla: m('T', ext, `VARIABLE x\nL == <<${strs}>>\nFirst == CHOOSE s \\in {L[i] : i \\in 1..5} : TRUE\nRank == CHOOSE i \\in 1..5 : L[i] = First\nInit == x = 0\nNext == x' = IF x < 3 * Rank THEN x + 1 ELSE x`) })),
  // TLCGet("level") of the next state inside ENABLED is 1 in TLC, whatever the level of the state
  ...[['is-one', "L' = 1 /\\ Next"], ['is-one-after-the-step', "Next /\\ L' = 1"], ['is-not-one-more', "Next /\\ L' = L + 1"]]
    .map(([n, e]) => ({ name: 'level-of-the-next-state-in-enabled-' + n, cfg: INV, tla: m('T', 'Naturals, TLC', `VARIABLE x\nL == TLCGet("level")\nInit == x = 0\nNext == x' = (x + 1) % 4\nInv == ENABLED (${e})`) })),
  // issue 101: temporal properties checked without the states where the steps of the search decide the
  // fairness conditions, and on kept states where they do not (see the module): every way of writing the
  // fairness, with every kind of property, alone, under a VIEW and under a CONSTRAINT
  ...['Spec', 'PerProc', 'PerAction', 'Strong', 'Whole', 'Mixed', 'Let', 'Other'].flatMap(spec => ['Live', 'Some', 'Often', 'Settles', 'Enters'].flatMap(prop =>
    [['', ''], ['-view', 'VIEW V\n'], ['-constraint', 'CONSTRAINT Few\n']].map(([n, extra]) => ({ name: `issue101-${spec}-${prop}${n}`.toLowerCase(), file: 'Issue101.tla',
      cfg: `SPECIFICATION ${spec}\nCONSTANT N = 3\nINVARIANT Mutex\nPROPERTY ${prop}\n${extra}` })))),
  // issue 142: a backslash word followed directly by letters is the longest word SANY knows, then an
  // identifier; a numeral is read as far as its digits go, and the backslash alone is set difference
  { name: 'issue142-backslash-words', file: 'Issue142.tla', cfg: INV0 },
  ...Object.entries({ 'numeral-then-identifier': '\\o17x = 1', 'no-numeral': '\\bX = 1', 'hex-digits': '\\hFG = 1', 'not-a-word': 'S \\mod 2 = 0' })
    .map(([n, e]) => ({ name: 'issue142-' + n, cfg: '', tla: m('T', 'Naturals', `S == {1, 2}\nASSUME ${e}`) })),
  // issue 143: an operator declared RECURSIVE and defined LOCAL is exported (see the module), through
  // EXTENDS, two of them, INSTANCE with and without a name and LOCAL INSTANCE; a LOCAL one is not
  ...Object.entries({ extends: ['EXTENDS Issue143Lib', ''], 'extends-twice': ['EXTENDS Issue143Mid', ''], instance: ['INSTANCE Issue143Lib', ''],
    'named-instance': ['EXTENDS Naturals\nI == INSTANCE Issue143Lib', 'I!'], 'local-instance': ['LOCAL INSTANCE Issue143Lib', ''], 'local-stays-local': ['EXTENDS Issue143Lib', '', ' + H'] })
    .map(([n, [head, p, more = '']]) => ({ name: 'issue143-recursive-local-' + n, cfg: 'INIT Init\nNEXT Next\n', also: ['Issue143Lib.tla', 'Issue143Mid.tla'],
      tla: `---- MODULE T ----\n${head}\nVARIABLE x\nInit == x = ${p}F(2) + ${p}G(3) + ${p}f[4]${more}\nNext == x' = x\n====\n` })),
  // issue 144: [{} -> S] is {<<>>} whatever S is: enumerated, counted, compared and in a state
  ...[['nat', 'Nat'], ['string', 'STRING'], ['seq', 'Seq({1})'], ['int', 'Int']].map(([n, r]) => ({ name: 'issue144-empty-domain-' + n, cfg: INV0,
    tla: m('T', 'Integers, Sequences, FiniteSets', `VARIABLES x, y\nS == [{} -> ${r}]\nInit == x \\in S /\\ y \\in {S, {<<>>}, {}}\nNext == y' \\in {S, {<<>>}} /\\ UNCHANGED x\n`
      + `Inv == Cardinality(S) = 1 /\\ S = {<<>>} /\\ Cardinality({S, {<<1>>}}) = 2 /\\ x \\in S /\\ \\A f \\in S : f = x /\\ (y # {} => y = S)`) })),
  // issue 155: [D -> {1}] and [D -> {}] over an infinite D are counted, compared and enumerated without
  // enumerating D; [Nat -> {}] has no initial state, while [Nat -> {1}] as a state value and S # {} are
  // refused as TLC refuses them
  ...[['nat', 'Nat'], ['int', 'Int'], ['string', 'STRING'], ['subset', 'SUBSET Nat']].map(([n, d]) => ({ name: 'issue155-infinite-domain-' + n, cfg: INV0,
    tla: m('T', 'Integers, FiniteSets', `VARIABLE y\nS == [${d} -> {1}]\nE == [${d} -> {}]\nInit == y \\in {1, 2}\nNext == y' = 3 - y\n`
      + `Inv == Cardinality(S) = 1 /\\ IsFiniteSet(S) /\\ S = [${d} -> {1}] /\\ Cardinality(E) = 0 /\\ IsFiniteSet(E) /\\ E = {} /\\ {} = E`
      + ` /\\ ~\\E f \\in E : TRUE /\\ \\A g \\in E : FALSE /\\ SUBSET E = {{}} /\\ E \\subseteq S /\\ Cardinality(SUBSET S) = 2`) })),
  ...Object.entries({ 'init-empty': ['y \\in [Nat -> {}]', 'TRUE'], 'init-one': ['y \\in [Nat -> {1}]', 'TRUE'], 'state-value-one': ['y = [Nat -> {1}]', 'TRUE'], 'not-empty-set': ['y = 1', '[Nat -> {1}] # {}'] })
    .map(([n, [init, inv]]) => ({ name: 'issue155-' + n, cfg: INV0, tla: m('T', 'Integers', `VARIABLE y\nInit == ${init}\nNext == UNCHANGED y\nInv == ${inv}`) })),
  { name: 'issue63-many-combinations', cfg: WIDE_CFG, tla: WIDE("x' + y' > x + y") },
  { name: 'issue63-many-combinations-quiet', cfg: WIDE_CFG, tla: WIDE("x' > x /\\ y >= 0", 'x') },
  { name: 'issue63-many-combinations-violated', cfg: WIDE_CFG, tla: WIDE("x' + y' > x + y /\\ ~(x = 39 /\\ y = 37 /\\ x' = 40)") },
  { name: 'issue63-many-combinations-quiet-violated', cfg: WIDE_CFG, tla: WIDE("x' > x /\\ y >= 0 /\\ ~(x = 39 /\\ y = 37)", 'x') },
  // A predicate TLC never evaluates (FuzzTLA EagerLeads): TLC checks the predicates of a tableau node in the
  // order of its particle closure and stops at the first false one, on every state it finds; where `b` is
  // false first, `Bad` (an error) is not reached, where `Bad` comes first or alone, it is
  ...Object.entries({
    leads: '[]b ~> Bad', 'eventually-always-leads': '<>[]b ~> Bad', 'implies-always': '[]b => []Bad',
    'implies-now': '[]b => Bad', 'nested-implies': '[]([]b => <>Bad)', 'not-eventually': '~<>([]b /\\ []~Bad)',
    plain: 'b ~> Bad', never: '[](x = 5) ~> Bad', enabled: '[]b ~> ENABLED Bad', 'leads-to-not': '[]b ~> ~Bad',
    // (particles of our tableau that TLC's has not: it splits a disjunction only when neither side is in
    // the particle yet, and it never asks them)
    'not-in-tlc-tableau': '(~Bad ~> ~b) => <>~b', 'not-in-tlc-tableau-disjunction': '((x = 1 ~> ~Bad) \\/ Bad) ~> ~b',
  }).map(([n, p]) => ({ name: 'tableau-order-' + n, cfg: 'SPECIFICATION Spec\nPROPERTY Prop\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Integers, Sequences', `VARIABLES x, b
Init == x = 0 /\\ b = FALSE
Next == x < 2 /\\ x' = x + 1 /\\ b' = FALSE
Spec == Init /\\ [][Next]_<<x, b>>
Bad == Head(<<>>) = x
Prop == ${p}`) })),
  ...evalErrors, ...javaErrors, ...incomplete, ...hugeSets,
  // `f @@ g` over keys that are all numbers or all strings is one merging pass, any other keys are sorted:
  // the first function's value stands for a key of both, and the result is a tuple or a record when its
  // domain says so (the search builds each function by `@@` and by a constructor: they must be one state)
  { name: 'function-merge', file: 'FcnMerge.tla' },
  // The search for a key in a domain or for an element in a set (`value::bsearch`) has a loop of its own
  // for a number among numbers, a model value among model values and a string among strings. Among
  // values of other kinds the answer, or TLC's refusal to compare, must be that of the general search.
  { name: 'search-among-other-kinds', cfg: SEARCH_CFG, tla: SEARCH(`/\\ (x \\in S) = (x \\in 1..3)
       /\\ a \\in S /\\ b \\in S
       /\\ F[a] = 10 /\\ F[b] = 12
       /\\ (x \\in DOMAIN F) = (x \\in {1, 2, 5})
       /\\ (x \\in DOMAIN F => F[x] = 10 + x)
       /\\ (x \\in DOMAIN G => G[x] = x * x)
       /\\ (x \\in DOMAIN G) = (x % 2 = 0)
       /\\ "s" \\in W /\\ "u" \\in W /\\ "v" \\notin W
       /\\ [F EXCEPT ![b] = x][b] = x
       /\\ [G EXCEPT ![4] = x][4] = x`) },
  ...Object.entries({ 'number-among-strings': 'x \\in W', 'string-among-numbers': '"s" \\in {1, 2, 3}', 'string-among-keys': 'F["s"] = 1', 'number-among-model-values-and-a-string': 'x \\in {a, "s", b}' })
    .map(([k, e]) => ({ name: 'search-' + k, cfg: SEARCH_CFG, tla: SEARCH('x < 2 \\/ ' + e) })),
  // x ^ y (FuzzTLA ZeroPow): 0^0 is TLC's error, as are a negative exponent and a result outside 32 bits
  ...Object.entries({
    'zero-zero': ['0^0', 'x'], 'zero-zero-naturals': ['0^0', 'x', 'Naturals'], 'zero-zero-next': ['0', 'IF x = 0 THEN 0^0 ELSE x'],
    'zero-zero-invariant': ['0', 'x', 'Integers', 'x^0 = 1'], 'zero-five': ['0^5', 'x'], 'one-zero': ['(-3)^0', 'x'],
    negative: ['2^(-1)', 'x'], 'negative-next': ['0', 'IF x = 0 THEN 0^(-1) ELSE x'], overflow: ['2^31', 'x'],
    'overflow-next': ['0', 'IF x = 0 THEN 3^40 ELSE x'], 'smallest-int': ['(-2)^31', 'x'], 'minus-one': ['(-1)^1000001', 'x'],
  }).map(([n, [init, next, ext = 'Integers', inv = 'TRUE']]) => ({ name: 'power-' + n, cfg: INV0, tla: m('T', ext, `VARIABLE x\nInit == x = ${init}\nNext == x' = ${next}\nInv == ${inv}`) })),
  // A worker of the parallel search lets go of the values of variables it has not met for a level; here
  // they come back, by a state, by a step that builds one and by a memo (see the module), also on the
  // way to a violation
  { name: 'worker-values-come-back', file: 'Returns.tla' },
  { name: 'worker-values-come-back-violated', file: 'Returns.tla', cfg: 'SPECIFICATION Spec\nINVARIANT Inv\nPROPERTY Grows Twice\nCHECK_DEADLOCK FALSE\n' },
  // A CONSTRAINT that gives the same in every state does not keep a search from its flat path: the
  // counts, and the behaviour to a violation inside the constraint
  { name: 'constraint-flat', file: 'FlatCon.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Con\nINVARIANT Inv\n' },
  { name: 'constraint-flat-violated', file: 'FlatCon.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Con\nINVARIANT Inv2\n' },
  // the same with workers, which take their flat path under such a constraint: a state outside it is never
  // a candidate, and has its invariants evaluated (here one fails only there, after many states)
  { name: 'constraint-flat-outside-violated', file: 'ConOut.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Bounded\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n' },
  { name: 'constraint-flat-outside', file: 'ConOut.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Bounded\nINVARIANT Inv2\nCHECK_DEADLOCK FALSE\n' },
  // states outside the constraint that several states of a level lead to: a worker evaluates such a state
  // where the level first meets it (the invariant that fails there, the constraint that fails there)
  { name: 'constraint-flat-outside-met-twice-violated', file: 'ConDup.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Bounded\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n' },
  { name: 'constraint-flat-outside-met-twice', file: 'ConDup.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Bounded\nINVARIANT Inv2\nCHECK_DEADLOCK FALSE\n' },
  { name: 'constraint-flat-outside-met-twice-error', file: 'ConDup.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Fails\nINVARIANT Inv2\nCHECK_DEADLOCK FALSE\n' },
  // a level that one state's successors make, so one worker found all of it and expands it first, the
  // others taking its chunks from the end (`par::Job::take`); an invariant that fails four levels on
  { name: 'uneven-level', file: 'Uneven.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv2\nCHECK_DEADLOCK FALSE\n' },
  { name: 'uneven-level-violated', file: 'Uneven.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n' },
  // constraints known to hold or not by the ids of the values they read: an error in the constraint before
  // one known false is reported, an invariant is evaluated in a state outside a constraint known false there
  { name: 'constraint-memo-error-before-known-false', file: 'ConMemo.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Fails Low\nINVARIANT Inv2\nCHECK_DEADLOCK FALSE\n' },
  { name: 'constraint-memo-outside-violated', file: 'ConMemo.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Low\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n' },
  { name: 'constraint-memo-conjuncts', file: 'ConMemo.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Both\nINVARIANT Inv2\nCHECK_DEADLOCK FALSE\n' },
  { name: 'constraint-memo-two', file: 'ConMemo.tla', cfg: 'INIT Init\nNEXT Next\nCONSTRAINT Low Both\nCHECK_DEADLOCK FALSE\n' },
  // the memos of invariant conjuncts and of action properties share their room by need
  { name: 'memo-room', file: 'MemoRoom.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nPROPERTY Prop\n' },
  { name: 'memo-room-violated', file: 'MemoRoom.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nINVARIANT Inv2\nPROPERTY Prop\n' },
  // var[a][b] read where the state has it, and an argument outside the domain of var[a]
  { name: 'nested-application', file: 'FnApp2.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n' },
  { name: 'nested-application-outside', file: 'FnApp2.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nINVARIANT Out\n' },
  { name: 'nested-application-outside-first', file: 'FnApp2.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nINVARIANT Out2\n' },
  { name: 'nested-application-outside-in-action', file: 'FnApp2.tla', cfg: 'INIT Init\nNEXT NextOut\nINVARIANT Inv\n' },
  // var[a][b] and var[a] with arguments at hand (constants of the action, bound variables, numbers),
  // read without a copy of the arguments: every shape of function (one over pairs, which is read the
  // general way after the first look), and an argument outside the domain
  // in an action (a number above the length, zero, a string) and in an invariant
  { name: 'hand-read', file: 'HandRead.tla' },
  ...Object.entries({
    'above': ['3', '"a"', 'Bounded Table Grid Zero'],
    'zero': ['0', '"a"', 'Bounded Table Grid Zero'],
    'key': ['2', '"c"', 'Bounded Table Grid Rec Zero'],
    'in-invariant': ['3', '"a"', 'Bounded Table Grid Rec Zero'],
  }).map(([n, [top, key, invs]]) => ({ name: 'hand-read-outside-' + n, file: 'HandRead.tla',
    cfg: `SPECIFICATION Spec\nCONSTANTS Top = ${top} Key = ${key}\nINVARIANTS ${invs}\nCHECK_DEADLOCK FALSE\n` })),
  // var[k] with a constant of the action for `k`: taken where the state has it once the step cache
  // stops noting what the actions read, which needs more states than the cases above have; and an
  // argument outside the domain read so
  ...Object.entries({ '': 'a', '-outside': 'e' }).map(([n, out]) => ({ name: 'hand-read-one' + n, file: 'HandReadOne.tla',
    cfg: `SPECIFICATION Spec\nINVARIANT Inv\nCONSTANTS K = 4 Out = "${out}"\nCHECK_DEADLOCK FALSE\n` })),
  // f[a, b] and f[<<a, b>>] of functions over tuples of numbers, and of a pair outside the domain
  { name: 'tuple-application', file: 'FnTup.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n' },
  { name: 'tuple-application-outside', file: 'FnTup.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nINVARIANT Out\nCHECK_DEADLOCK FALSE\n' },
  { name: 'tuple-application-other-kinds', file: 'FnTup.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT NamedInv\nCHECK_DEADLOCK FALSE\n' },
  // LET definitions that are functions of a parameter or a bound variable, met again with the same values
  { name: 'let-of-bound-names', file: 'LetMemo.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n' },
  { name: 'let-of-bound-names-violated', file: 'LetMemo.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv2\n' },
  // a function of the state applied many times in one state, kept for the state it was found in: also
  // while the initial states are built, in an action that reads the next state, and in two instances
  { name: 'function-of-the-state-again', file: 'FnMemo.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n' },
  { name: 'function-of-the-state-again-violated', file: 'FnMemo.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv2\n' },
  { name: 'function-of-the-state-again-instances', file: 'FnMemoInst.tla', cfg: INV, also: ['FnMemoInner.tla'] },
  // x \in S in the initial predicate with an S that is the same everywhere, and with one that is not;
  // invariants of initial states asked conjunct by conjunct
  { name: 'initial-set-of-instances', file: 'InitSetInst.tla', cfg: 'INIT Init\nNEXT Next\n', also: ['InitSetInner.tla'] },
  { name: 'initial-set-of-let', file: 'InitSetLet.tla', cfg: 'CONSTANT N = 2\nINIT Init\nNEXT Next\n' },
  { name: 'initial-set-of-let-invariant', file: 'InitSetLet.tla', cfg: 'CONSTANT N = 2\nINIT Init\nNEXT Next\nINVARIANT Inv\n' },
  { name: 'initial-set-of-let-invariant-error', file: 'InitSetLet.tla', cfg: 'CONSTANT N = 2\nINIT Init\nNEXT Next\nINVARIANT Inv2\n' },
  // (definitions that read a variable assigned before them: not the same everywhere)
  { name: 'initial-set-of-a-state-definition', cfg: 'INIT Init\nNEXT Next\n',
    tla: `---- MODULE InitSetVar ----\nEXTENDS Naturals\nVARIABLES x, y, z\nUpto == 0..x\nPairs == {<<x, i>> : i \\in 0..1}\nInit == x \\in 0..3 /\\ y \\in Upto /\\ z \\in Pairs\nNext == UNCHANGED <<x, y, z>>\n====\n` },
  // <<A>>_v in a temporal property (FuzzTLA AngleStutter): TLC evaluates v first and A only on a step that
  // changes v, on every step it finds
  ...Object.entries({
    stutter: '<>~<>(<<CASE b -> FALSE>>_b)',
    'stutter-violated': '[]<>(<<CASE b -> FALSE>>_b)', 'stutter-head': '<>~<>(<<Head(<<>>) = x>>_b)',
    'stutter-head-violated': '[]<>(<<Head(<<>>) = x>>_b)', 'changing-subscript': '<>~<>(<<CASE b -> FALSE>>_x)',
    'transient-step': "<>~<>(<<CASE x' = x -> FALSE [] x' = 2 -> FALSE>>_x)",
  }).map(([n, p]) => ({ name: 'angle-' + n, cfg: 'SPECIFICATION Spec\nPROPERTY Prop\nCHECK_DEADLOCK FALSE\n', tla: m('T', 'Integers, Sequences', `VARIABLES x, b
Init == x = 0 /\\ b \\in BOOLEAN
Next == x < 2 /\\ x' = x + 1 /\\ b' = FALSE
Spec == Init /\\ [][Next]_<<x, b>>
Prop == ${p}`) })),
  // ... and given an interval of two billion numbers, which is not kept: it is not looked at either
  { name: 'let-of-an-interval', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n',
    tla: `---- MODULE LetIv ----\nEXTENDS Integers\nVARIABLE x\nOp(S) == LET b == 5 \\in S IN b\nInit == x = 0\nNext == x < 4 /\\ x' = x + 1\nInv == \\A k \\in 1..10 : \\A S \\in {0..(x * 500000000)} : x = 0 \\/ Op(S)\n====\n` },
  // Values of several kinds: every answer TLC gives in one invariant, and one case for each refusal
  { name: 'mixed-answers', cfg: MIXED_CFG, tla: MIXED(MIXED_ANSWERS.map(e => `/\\ (${e})`).join('\n       ')) },
  ...MIXED_REFUSALS.map((e, i) => ({ name: 'mixed-refusal-' + (i + 1), cfg: MIXED_CFG, tla: MIXED('x < 1 \\/ ' + e) })),
  ...MIXED_STATES.map(([init, next], i) => ({ name: 'mixed-state-' + (i + 1), cfg: MIXED_CFG, tla: MIXED('TRUE', init, next) })),
  // issue 139: TLCCache kept the first value of a state-level expression for the whole run (a missed and
  // a false violation), and the levels it is scoped by (see the module)
  ...[['missed', 'x', 'Cached = 0'], ['false', 'x + 1', 'Cached = x + 1']].map(([k, e, inv]) => ({ name: 'tlccache-state-level-' + k, cfg: INV,
    tla: m('Cache', 'Naturals, TLCExt', `VARIABLE x\nCached == TLCCache(${e}, {})\nInit == x = 0\nNext == x < 3 /\\ x' = x + 1\nInv == ${inv}`) })),
  { name: 'tlccache-levels', file: 'TLCCache.tla', also: ['TLCCacheInner.tla'] },
  // \A and LET operators inside an action, compiled: the rest of the action follows once per way of
  // satisfying the body over all bindings, as in TLC
  { name: 'action-forall', file: 'ActionForall.tla' },
  { name: 'action-forall-violated', file: 'ActionForall.tla', cfg: 'SPECIFICATION Spec\nINVARIANT TypeOK Small\n' },
  // a prime behind a LET name or a parameter (`compile/primes.rs`): a value was kept from an earlier x', a
  // name was primed after it had been replaced by its value, and \A lost what its body assigned.
  // (SelectSeq is left to the tree-walker.)
  ...Object.entries({
    'kept-let': "Next == LET a == x'  b == Len(SelectSeq(<<2>>, LAMBDA i : i = a)) IN x' \\in 0..2 /\\ y' = b",
    'kept-argument': "Set(v) == (UNCHANGED x \\/ x' = 2) /\\ y' = v\nOp(a) == Set(Len(SelectSeq(<<2>>, LAMBDA i : i = a)))\nNext == Op(x')",
    'kept-exists': "Op(a) == LET b == Len(SelectSeq(<<2>>, LAMBDA i : i = a)) IN (\\E i \\in 0..2 : a = i) /\\ y' = b\nNext == Op(x')",
    'kept-implied': "X == x'\nNext == LET a == x'  b == Len(SelectSeq(<<2>>, LAMBDA i : i = a)) IN (TRUE => x >= 0 /\\ X \\in 0..2) /\\ y' = b",
    'kept-left-let': "Next == LET a == x'  b == Len(SelectSeq(<<2>>, LAMBDA i : i = a)) IN (LET c == a IN c) \\in 0..2 /\\ y' = b",
    'kept-same-name': "Next == LET RECURSIVE c  Act == LET a == 3  b == Len(SelectSeq(<<2>>, LAMBDA i : i = c)) IN c \\in 0..2 /\\ y' = b  a == x'  c == a IN Act",
    'shared-parameter': "Op(q) == LET b == q' IN q >= 0 /\\ y' = Len(SelectSeq(<<q>>, LAMBDA i : i # b))\nNext == x' \\in 0..2 /\\ Op(x)",
    'shared-callee': "New(v) == v'\nOp(q) == LET b == New(q) IN q >= 0 /\\ y' = Len(SelectSeq(<<q>>, LAMBDA i : i # b))\nNext == x' \\in 0..2 /\\ Op(x)",
    'shared-replaced': "New(v) == v'\nHook(v) == v\nOp(q) == LET b == Hook(q) IN q >= 0 /\\ y' = Len(SelectSeq(<<q>>, LAMBDA i : i # b))\nNext == x' \\in 0..2 /\\ Op(x)",
    'shared-instance': "I(v) == INSTANCE PrimedInner\nOp(q) == LET b == I(q)!New IN q >= 0 /\\ y' = Len(SelectSeq(<<q>>, LAMBDA i : i # b))\nNext == x' \\in 0..2 /\\ Op(x)",
    'shared-recursive': "RECURSIVE R(_, _)\nR(n, p) == IF n = 0 THEN Len(SelectSeq(<<1>>, LAMBDA i : p)) ELSE R(n - 1, p)\n"
      + "Op(q) == q >= 0 /\\ y' = R(1, ENABLED (q' = 7))\nNext == x' \\in 0..2 /\\ Op(x)",
    'shared-let': "Next == x' = 0 /\\ y' = LET a == x'  b == Len(SelectSeq(<<7>>, LAMBDA i : i = a))  e == ENABLED (x' = 7 /\\ b = 1) IN b + Len(SelectSeq(<<1>>, LAMBDA i : e))",
    'shared-invariant': "Op(q) == LET e == ENABLED (q' = 7) IN q >= 0 /\\ SelectSeq(<<1>>, LAMBDA i : e) = <<1>>\nNext == x' \\in 0..2 /\\ y' = 0\nInv == Op(x)",
    'forall-let': "Next == LET A(i) == y' = i IN (\\A i \\in {0} : A(i)) /\\ y' \\in 0..1 /\\ x' \\in 0..2",
    'forall-parameter': "All(A) == \\A i \\in {0} : A\nNext == All(y' = 0) /\\ y' \\in 0..1 /\\ x' \\in 0..2",
    // (actions split out of a LET whose last definition is a constant evaluated by then)
    'split-kept': "Set(v) == x' \\in 0..2 /\\ y' = v\nNext == \\E p \\in {1, 2} : LET a == x'  K == {1} IN \\E j \\in K : p = 2 /\\ Set(a)",
    'split-forall': "Next == \\E p \\in {1, 2} : LET A(i) == y' = i  K == {1} IN \\E j \\in K : (\\A i \\in {0} : A(i)) /\\ y' \\in 0..1 /\\ x' \\in 0..2",
  }).map(([n, defs]) => ({ name: 'primed-name-' + n, cfg: INV + (defs.includes('Hook') ? 'CONSTANT Hook <- New\n' : ''), also: ['PrimedInner.tla'],
    tla: m('PrimedName', 'Naturals, Sequences', `VARIABLES x, y\nInit == x = 0 /\\ y = 0\n${defs}${defs.includes('Inv ==') ? '' : '\nInv == y = 0'}`) })),
  // issue 266: such an action is left to the tree-walker, which computed an argument that reads the next
  // state again at every use (exponential in the depth of a recursion; these fail by timing out). Sum reads
  // its set three times, 26 deep; Count its sequence three times, 40 and 45 deep, in each of two next
  // states, and the count of one must not be taken for the other (Inv)
  { name: 'issue266-recursion-over-primed-set', cfg: INV, tla: m('PrimedSum', 'Naturals', `VARIABLES x, y
RECURSIVE Sum(_)
Sum(S) == IF S = {} THEN 0 ELSE LET m == CHOOSE v \\in S : TRUE IN m + Sum(S \\ {m})
Op(a) == LET t == Sum(a[1]) IN y' \\in {t, 0}
Init == x = <<>> /\\ y = 0
Next == x' = <<1..26>> /\\ Op(x')
Inv == y \\in {0, 351}`) },
  { name: 'issue266-recursion-over-primed-sequence', cfg: INV, tla: m('PrimedCount', 'Naturals, Sequences', `VARIABLES x, y
RECURSIVE Count(_)
Count(s) == IF s = <<>> THEN 0 ELSE 1 + Count(SubSeq(s, 2, Len(s)))
Op(a) == LET t == Count(a) IN x' \\in {[i \\in 1..40 |-> i], [i \\in 1..45 |-> i]} /\\ y' \\in {t, 0}
Init == x = <<>> /\\ y = 0
Next == Op(x')
Inv == y \\in {0, Len(x)}`) },
  // `x \in SUBSET S` and `x \subseteq S` in an invariant, remembered by element in a search on ids: an
  // element outside S that comes late is found, and a conjunct whose S reads a variable is not remembered
  { name: 'subset-memo', file: 'SubsetMemo.tla' },
  { name: 'subset-memo-violated', file: 'SubsetMemo.tla', cfg: 'INIT Init\nNEXT Next\nCONSTANT Bad = 4\nINVARIANT TypeOK\n' },
  { name: 'subset-memo-reads-variable', file: 'SubsetMemo.tla', cfg: 'INIT Init\nNEXT Next\nCONSTANT Bad = 3\nINVARIANT TypeOK Bounded\n' },
  // (S reads x itself: its elements were all in S once, the set of three of them is not)
  { name: 'subset-memo-reads-itself', cfg: INV0, tla: m('SubsetSelf', 'Naturals, FiniteSets', `VARIABLE msgs
Init == msgs = {}
Next == \\E v \\in 0..3 : msgs' = msgs \\cup {v}
Inv == msgs \\subseteq {v \\in 0..3 : Cardinality(msgs) < 3}`) },
  // Operators of a LET as actions: Next is taken apart through them (L(1), L(2), the two parts of Op for
  // M, T), and the fairness conditions name the same actions through a LET of their own and directly
  ...['P1', 'P2', 'P3'].map(p => ({ name: 'let-operator-actions-' + p.toLowerCase(), cfg: `SPECIFICATION Spec\nPROPERTY ${p}\n`, tla: m('LetLive', 'Naturals', `VARIABLES x, y
Init == x = 0 /\\ y = 0
Op(i, j) == \\/ x + i <= 3 /\\ x' = x + i /\\ y' = j
            \\/ x = 3 /\\ x' = 0 /\\ y' = j
Next == LET L(i) == Op(i, y)
            M == Op(0, 1)
            T == y = 1 /\\ y' = 0 /\\ x' = x
        IN L(1) \\/ L(2) \\/ M \\/ T
Fair == LET L(i) == Op(i, y) IN WF_<<x, y>>(L(1)) /\\ SF_<<x, y>>(Op(0, 1)) /\\ WF_<<x, y>>(Next)
Spec == Init /\\ [][Next]_<<x, y>> /\\ Fair
P1 == []<>(x = 3)
P2 == []<>(y = 1)
P3 == <>[](y = 0)`) })),
  // UNCHANGED e with x not yet assigned (FuzzTLA): TLC assigns x where e is x behind LETs, names without
  // arguments, an instance's substitution or a tuple of such, and evaluates e in the next state otherwise
  // (an operator with arguments, an instance's operator that is a tuple, IF, a LET of a tuple), which fails
  ...Object.entries({
    let: 'UNCHANGED (LET y == x IN y)', 'let-nested': 'UNCHANGED (LET y == x IN LET q == y IN q)',
    'let-of-name': 'UNCHANGED (LET y == Z IN y)', 'let-of-instance': 'UNCHANGED (LET y == M!V IN y)',
    'let-in-tuple': 'UNCHANGED <<LET y == x IN y, Z>>', 'let-in-subscript': '[FALSE]_(LET y == x IN y)',
    'let-as-argument': 'Op2(LET y == x IN y)', 'tuple-as-argument': 'Op2(<<x>>)', name: 'UNCHANGED Z3',
    instance: 'UNCHANGED M!V', 'inside-instance': 'M!N', 'let-inside-instance': 'M!L',
    'operator-call': 'UNCHANGED Op(x)', 'operator-call-in-tuple': 'UNCHANGED <<Op(x)>>', 'instance-tuple': 'UNCHANGED M!T',
    'let-of-tuple': 'UNCHANGED (LET y == x IN <<y>>)', 'let-of-call': 'UNCHANGED (LET y == x IN Op(y))',
    if: 'UNCHANGED (IF TRUE THEN x ELSE x)', case: 'UNCHANGED (CASE TRUE -> x)', 'if-assigned': "x' = 0 /\\ UNCHANGED (IF TRUE THEN x ELSE x)",
  }).map(([n, e]) => ({ name: 'unchanged-' + n, cfg: 'INIT Init\nNEXT Next\n', also: ['UnchangedInner.tla'], tla: m('T', 'Naturals', `VARIABLES x, z
Init == x = 0 /\\ z = 0
Op(a) == a
Op2(a) == UNCHANGED a
Z == x
Z3 == LET y == x IN y
M == INSTANCE UnchangedInner WITH w <- x
Next == z' = z /\\ ${e}`) })),
  // invariants and properties that TLC decides before it computes a state (FuzzTLA): a definition that is
  // constant to TLC has its value; TRUE is not checked, anything else is refused (151). A body that is a
  // number, a definition that reads TLCGet, one that fails to evaluate, or one replaced by another
  // definition is checked on the states.
  ...Object.entries({
    'invariant-false': ['Inv == 1 = 2', 'INVARIANT Inv'], 'invariant-true': ['Inv == 1 = 1', 'INVARIANT Inv'],
    'invariant-number': ['Inv == 1 + 1', 'INVARIANT Inv'], 'invariant-numeral': ['Inv == 3', 'INVARIANT Inv'],
    'invariant-let': ['Inv == LET a == 3 IN a = 4', 'INVARIANT Inv'], 'invariant-fails': ['Inv == CHOOSE n \\in {} : TRUE', 'INVARIANT Inv'],
    'invariant-unsortable': ['Inv == [i \\in 1..2 |-> {i, "abc"}]', 'INVARIANT Inv'], 'invariant-tlcget': ['Inv == TLCGet("level") < 100', 'INVARIANT Inv'],
    'invariant-replaced': ['Inv == TRUE\nOther == FALSE', 'CONSTANT Inv <- Other\nINVARIANT Inv'], 'invariant-given-a-value': ['Inv == TRUE', 'CONSTANT Inv = FALSE\nINVARIANT Inv'],
    'invariant-constant': ['', 'INVARIANT C'], 'invariant-false-after-true': ['T == TRUE\nInv == FALSE', 'INVARIANT T\nINVARIANT Inv'],
    'invariant-false-and-state': ['S == x < 5\nInv == FALSE', 'INVARIANT S\nINVARIANT Inv'],
    'property-false': ['P == 1 = 2', 'PROPERTY P'], 'property-true': ['P == TRUE', 'PROPERTY P'],
    'property-false-conjunct': ['F == FALSE\nP == F /\\ <>(x = 1)', 'PROPERTY P'], 'property-false-literal': ['P == FALSE /\\ <>(x = 1)', 'PROPERTY P'],
    'property-true-conjunct': ['T == TRUE\nP == T /\\ <>(x = 1)', 'PROPERTY P'], 'property-number-conjunct': ['N == 7\nP == N /\\ <>(x = 1)', 'PROPERTY P'],
    'property-constant-conjunct': ['P == C /\\ <>(x = 1)', 'PROPERTY P'], 'property-bound-variable': ['P == \\A q \\in {FALSE} : q /\\ <>(x = 1)', 'PROPERTY P'],
    'property-forall-empty': ['P == \\A q \\in {} : x = q', 'PROPERTY P'], 'property-forall-empty-temporal': ['P == \\A q \\in {} : <>(x = q)', 'PROPERTY P'],
    'property-forall-state': ['P == \\A q \\in {2, 0} : x # q', 'PROPERTY P'], 'property-implies-tautology': ['F == FALSE\nP == F => <>(x = 1)', 'PROPERTY P'],
  }).map(([n, [defs, cfg]]) => ({ name: 'constant-' + n, cfg: `SPECIFICATION Spec\nCONSTANT C = FALSE\n${cfg}\n`, tla: m('K', 'Integers, TLC', `CONSTANT C\nVARIABLE x\nInit == x = 0\nNext == x' = (x + 1) % 3\nSpec == Init /\\ [][Next]_x\n${defs}`) })),
  // (without a SPECIFICATION: the invariant is refused before TLC looks for the initial predicate)
  { name: 'constant-invariant-false-without-init', cfg: 'NEXT Next\nINVARIANT Inv\n', tla: m('K', 'Integers', 'VARIABLE x\nNext == x\' = x\nInv == FALSE') },
  // An error in the body of a function constructor (FuzzTLA): TLC builds the function inside its value,
  // and its second pass reports the error as "TLC was unable to fingerprint" (75), an Assert too. Applied
  // where it is written, the function is not built and the error is the operator's own (255).
  ...Object.entries({
    argument: "Act(a) == x' = [t \\in {1} |-> a]\nNext == Act(Head(<<>>))",
    variant: "Variant(tag, v) == [t \\in {tag} |-> v]\nNext == x' \\in {Variant(\"A\", Head(<<>>)), x}",
    disabled: "Next == x' = [t \\in {1} |-> Head(<<>>)] /\\ FALSE",
    second: "Next == \\E v \\in {1, 2} : x' = [t \\in {1} |-> IF v = 2 THEN Head(<<>>) ELSE v]",
    'two-bounds': "Next == x' = [t \\in {1}, u \\in {2} |-> Head(<<>>)]",
    sequence: "Next == x' = Len([t \\in 1..2 |-> Head(<<>>)])",
    compared: "Next == x' = 1 /\\ [t \\in {1} |-> Head(<<>>)] = [t \\in {1} |-> 1]",
    definition: "f[t \\in {1}] == Head(<<>>)\nNext == x' = f",
    assert: "Next == x' = [t \\in {1} |-> Assert(FALSE, \"boom\")]",
    general: "Next == x' = [t \\in {1} |-> CHOOSE y \\in {} : TRUE]",
    applied: "Next == x' = [t \\in {1} |-> Head(<<>>)][1]",
    'applied-let': "Next == LET f == [t \\in {1} |-> Head(<<>>)] IN x' = f[1]",
    'applied-inner': "Next == x' = [t \\in {1} |-> [u \\in {1} |-> Head(<<>>)][1]]",
    init: "Next == x' = x",
  }).map(([n, e]) => ({ name: 'fcn-value-error-' + n, cfg: 'INIT Init\nNEXT Next\n', tla: m('T', 'Naturals, Sequences, TLC', `VARIABLE x
${e}
Init == x = ${n === 'init' ? '[t \\in {1} |-> Head(<<>>)]' : '0'}`) })),
  // TLC evaluates a VIEW outside its second pass's tool: there the error is the operator's own (255), on
  // an initial state 75 without "unable to fingerprint".
  ...[['view', 1], ['view-init', 0]].map(([n, at]) => ({ name: 'fcn-value-error-' + n, cfg: 'INIT Init\nNEXT Next\nVIEW V\n', tla: m('T', 'Naturals, Sequences', `VARIABLE x
Init == x = 0
Next == x' = (x + 1) % 3
V == IF x = ${at} THEN [t \\in {1} |-> Head(<<>>)] ELSE x`) })),
  // TLC evaluates the function of an application keep-lazy: a function constructor under it is not built
  // there, and its value has no source. Built later inside a tuple, set or record the step made (as it is
  // fingerprinted, compared or asked for a member), its error is "unable to fingerprint" (75); built by
  // itself (a variable's value, applied, on the left of =), the error is its own (255).
  ...Object.entries({
    selected: "x' = <<G(1)>>[1]",
    'in-tuple': "x' = <<<<G(1)>>[1]>>",
    'in-set': "x' = {<<G(1)>>[1]}",
    'in-record': "x' = [f |-> <<G(1)>>[1]]",
    'member': "x' = IF <<G(1)>>[1] \\in {1} THEN 1 ELSE 2",
    'applied-again': "x' = <<G(1)>>[1][1]",
    'compared': "x' = (<<G(1)>>[1] = <<G(1)>>[1])",
    'compared-inside': "x' = <<G(1) = G(1)>>[1]",
    // (a scalar on the left refuses without building it: TLC's error is its own, and 75 all the same)
    'scalar-compared': "x' = (1 = <<G(1)>>[1])",
    'string-compared': "x' = (\"a\" = <<G(1)>>[1])",
    'member-inside': "x' = <<G(1) \\in {G(1)}>>[1]",
    'set-selected': "x' = <<{G(1)}>>[1]",
    'tuple-selected': "x' = <<<<G(1)>>>>[1]",
    'tuple-applied': "x' = <<<<G(1)>>>>[1][1]",
    'operator': "x' = Op(G(1))[1]",
    'operator-in-tuple': "x' = <<Op(G(1))[1]>>",
    'let': "x' = (LET t == <<G(1)>> IN t)[1]",
    'field': "x' = [a |-> G(1)].a",
    'field-applied': "x' = [a |-> G(1)].a[1]",
    'inner': "x' = <<[u \\in {1} |-> G(1)]>>[1][1]",
    'inner-applied': "x' = <<[u \\in {1} |-> G(1)]>>[1][1][1]",
    'appended': "x' = Append(<<>>, <<G(1)>>[1])[1]",
    // (TLC's search counts the successor it cannot fingerprint, after the two before it)
    'third': "\\E v \\in {1, 2, 3} : x' = IF v = 3 THEN <<G(1)>>[1] ELSE v",
    // (FuzzTLA d5bd85b0: the error comes in a guard, where an argument of the function is an error)
    'fold': "x' = <<1, C>>[1]",
    'fold-built': "x' = C",
  }).map(([n, e]) => ({ name: 'fcn-value-keep-lazy-' + n, cfg: 'INIT Init\nNEXT Next\n', tla: m('T', 'Naturals, Sequences', `VARIABLE x
G(k) == [t \\in {k} |-> Head(<<>>)]
Op(s) == <<s>>
Variant(tag, v) == [t \\in {tag} |-> v]
GetOrElse(tag, v, d) == IF tag \\in DOMAIN v THEN v[tag] ELSE d
RECURSIVE Fold(_, _, _)
Fold(F(_, _), v, S) == IF S = {} THEN v ELSE LET w == CHOOSE y \\in S : TRUE IN Fold(F, F(v, w), S \\ {w})
Step(acc, n) == GetOrElse("A", Head(SubSeq(Append(<<Variant("A", 1)>>, Variant("A", acc)), n, 1)), acc) % n
C == CASE Fold(Step, 1, {1, 2, 3}) >= 1 -> Variant("B", "d")
Init == x = 0
Next == ${e}`) })),
  // An EXCEPT with several paths changes in place what its earlier paths made (and only that).
  { name: 'except-paths-in-place', file: 'ExceptPaths.tla' },
  { name: 'except-path-into-non-function', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('ExceptErr', 'Naturals', 'VARIABLES msgs\nInit == msgs = [i \\in 1..2 |-> [j \\in 1..2 |-> 0]]\nNext == msgs\' = [msgs EXCEPT ![1] = 5, ![1][2] = 3]') },
  // A record constructor on the left of \in is looked for in the set without being made.
  { name: 'record-in-without-record', file: 'RecordIn.tla' },
  { name: 'record-in-mixed-values', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('RecInMixed', 'Naturals', 'VARIABLES msgs\nInit == msgs = {[a |-> 1], [a |-> 2]}\nNext == [a |-> 1, b |-> {1}] \\notin msgs /\\ [b |-> 2, a |-> 1] \\notin msgs /\\ msgs\' = msgs \\cup {[a |-> 3, b |-> {3}], [a |-> 3, b |-> 3]}') },
  // x = "s" compares the string by its id; m.f = "s" reads the field where the record is.
  { name: 'string-eq-non-string', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('StrEqErr', 'Naturals', 'VARIABLES msgs\nInit == msgs = 1\nNext == msgs = "a" /\\ msgs\' = msgs') },
  { name: 'string-eq-field-non-string', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('StrEqFieldErr', 'Naturals', 'VARIABLES msgs\nInit == msgs = {[type |-> 1]}\nNext == \\E m \\in msgs : m # 0 /\\ m.type = "a" /\\ msgs\' = msgs') },
  // \E m \in S : m.f = "s" /\ ... and {m \in S : m.f = "s" /\ ...} pass over the elements for
  // which the first conjunct is false; an element without the field or with a value of another kind
  // is left to the body, which reports the error TLC reports.
  { name: 'exists-field-skip', file: 'ExistsField.tla' },
  { name: 'exists-field-skip-missing', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('PreErrField', 'Naturals', 'VARIABLES msgs\nInit == msgs = {[type |-> "b", v |-> 0], [v |-> 1]}\nNext == \\E m \\in msgs : m.type = "a" /\\ msgs\' = msgs') },
  { name: 'exists-field-skip-filter', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('PreErrFilter', 'Naturals', 'VARIABLES msgs\nInit == msgs = {[type |-> "b", v |-> 0], [v |-> 1]}\nNext == {m \\in msgs : m.type = "a"} = {} /\\ msgs\' = msgs') },
  { name: 'exists-field-skip-negated', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('PreErrExists', 'Naturals', 'VARIABLES msgs\nInit == msgs = {[type |-> "b", v |-> 0], [type |-> 2]}\nNext == ~\\E m \\in msgs : m.type = "a" /\\ msgs\' = msgs') },
  // A conjunct x \in [S -> T] of an invariant is known by the values of the function and its domain:
  // a function made of values seen before is not known with another domain, nor with a new value.
  { name: 'fnset-memo-tuple-domain', cfg: INV, tla: m('FnSetTupleDom', 'Naturals, Sequences', `VARIABLE f
Init == f = <<0, 1>>
Next == \\/ f' = [f EXCEPT ![1] = (@ + 1) % 3, ![2] = (@ + 2) % 3]
        \\/ Len(f) = 2 /\\ f[1] = 2 /\\ f' = Append(f, 1)
Inv == f \\in [1..2 -> 0..2]`) },
  { name: 'fnset-memo-record-domain', cfg: INV, tla: m('FnSetRecordDom', 'Naturals', `VARIABLE r
Init == r = [a |-> 0, b |-> 1]
Next == \\/ r' = [a |-> r.b, b |-> (r.a + 1) % 3]
        \\/ r.a = 2 /\\ r' = [a |-> r.a, c |-> r.b]
Inv == r \\in [{"a", "b"} -> 0..2]`) },
  { name: 'fnset-memo-function-domain', cfg: INV, tla: m('FnSetFcnDom', 'Naturals, TLC', `VARIABLE f
Init == f = (1 :> 0) @@ (3 :> 1)
Next == \\/ f' = (1 :> f[3]) @@ (3 :> (f[1] + 1) % 3)
        \\/ f[1] = 2 /\\ f' = (1 :> f[1]) @@ (4 :> f[3])
Inv == f \\in [{1, 3} -> 0..2]`) },
  { name: 'fnset-memo-nested', cfg: INV, tla: m('FnSetNested', 'Naturals', `VARIABLE g
Init == g = [i \\in 1..2 |-> [j \\in 1..2 |-> 0]]
Next == \\E i, j \\in 1..2 : g' = [g EXCEPT ![i][j] = (@ + i) % 4]
Inv == g \\in [1..2 -> [1..2 -> 0..2]]`) },
  { name: 'fnset-memo-holds', cfg: INV, tla: m('FnSetHolds', 'Naturals', `VARIABLE g
Init == g = [i \\in 1..3 |-> 0]
Next == \\E i \\in 1..3 : g' = [g EXCEPT ![i] = (@ + i) % 4]
Inv == g \\in [1..3 -> 0..3] /\\ g[1] < 4`) },
  // var[a][b] read where the state has it, and Head and Len of a sequence without the call: the
  // same values, and the errors of the operators themselves.
  { name: 'nested-reads-head-len', cfg: INV, tla: m('NestedReads', 'Naturals, Sequences, TLC', `VARIABLES net, r, f
Init == /\\ net = [p \\in 1..2 |-> [q \\in 1..2 |-> <<>>]]
        /\\ r = [a |-> <<1, 2>>, b |-> <<3>>]
        /\\ f = (1 :> <<0>>) @@ (3 :> <<1, 1>>)
Next == \\E p, q \\in 1..2 :
          /\\ Len(net[p][q]) < 2
          /\\ net' = [net EXCEPT ![p][q] = Append(@, p + q)]
          /\\ r' = [r EXCEPT !["a"] = IF Len(r["a"]) > 0 /\\ r["a"][1] = 1 THEN Tail(@) ELSE <<1, 2>>]
          /\\ f' = [f EXCEPT ![3] = <<(f[3][1] + Head(f[1])) % 3, f[3][2]>>]
Inv == \\A p, q \\in 1..2 : net[p][q] = <<>> \\/ Head(net[p][q]) = p + q`) },
  { name: 'nested-read-head-empty', cfg: INV, tla: m('NestedHeadEmpty', 'Naturals, Sequences', `VARIABLE net
Init == net = [p \\in 1..2 |-> [q \\in 1..2 |-> <<>>]]
Next == Head(net[1][2]) = 0 /\\ net' = net
Inv == TRUE`) },
  { name: 'nested-read-len-not-sequence', cfg: INV, tla: m('NestedLenNotSeq', 'Naturals, Sequences', `VARIABLE net
Init == net = [p \\in 1..2 |-> [q \\in 1..2 |-> {q}]]
Next == Len(net[1][2]) = 0 /\\ net' = net
Inv == TRUE`) },
  { name: 'nested-read-out-of-domain', cfg: INV, tla: m('NestedOutOfDomain', 'Naturals, Sequences', `VARIABLE net
Init == net = [p \\in 1..2 |-> <<p, p>>]
Next == net[2][3] = 0 /\\ net' = net
Inv == TRUE`) },
  { name: 'nested-read-first-out-of-domain', cfg: INV, tla: m('NestedFirstOutOfDomain', 'Naturals, Sequences', `VARIABLE net
Init == net = [p \\in 1..2 |-> <<p, p>>]
Next == net[3][1] = 0 /\\ net' = net
Inv == TRUE`) },
  { name: 'nested-read-record-missing', cfg: INV, tla: m('NestedRecordMissing', 'Naturals, Sequences', `VARIABLE r
Init == r = [a |-> <<1>>]
Next == r["b"][1] = 0 /\\ r' = r
Inv == TRUE`) },
  // An invariant whose conjuncts the initial predicate found to hold in an initial state (Init == TypeOK
  // /\ IInv, INVARIANT TypeOK /\ IInv), and invariants with other conjuncts, with TLCGet("level"), and
  // with the same conjunct in another instance.
  { name: 'initial-predicate-invariant', file: 'InitHeld.tla', cfg: 'INIT Init\nNEXT Stay\nINVARIANT Inv\n' },
  { name: 'initial-predicate-invariant-step', file: 'InitHeld.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT TypeOK\nINVARIANT Inv\n' },
  { name: 'initial-predicate-invariant-other', file: 'InitHeld.tla', cfg: 'INIT Init\nNEXT Stay\nINVARIANT Inv2\n' },
  { name: 'initial-predicate-invariant-more', file: 'InitHeld.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv3\n' },
  { name: 'initial-predicate-invariant-level', file: 'InitHeld.tla', cfg: 'INIT InitL\nNEXT Stay\nINVARIANT Inv\nINVARIANT Lvl\n' },
  // a part of the initial predicate that gives variables their values holds in the initial states made from
  // it: an invariant with that part is not evaluated there, and is in every other state
  { name: 'initial-predicate-values-step', file: 'InitGen.tla', cfg: 'INIT Init\nNEXT Grow\nINVARIANT Small\nCHECK_DEADLOCK FALSE\n' },
  { name: 'initial-predicate-values-later-part', file: 'InitGen.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Range\nINVARIANT Lim\nCHECK_DEADLOCK FALSE\n' },
  { name: 'initial-predicate-values-whole', file: 'InitGen.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n' },
  { name: 'initial-predicate-values-other-part', file: 'InitGen.tla', cfg: 'INIT Init2\nNEXT Grow\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n' },
  { name: 'initial-predicate-values-other-part-step', file: 'InitGen.tla', cfg: 'INIT Init2\nNEXT Grow\nINVARIANT Lim\nINVARIANT Small\nCHECK_DEADLOCK FALSE\n' },
  { name: 'initial-predicate-values-holds', file: 'InitGen.tla', cfg: 'INIT Init\nNEXT Stay\nINVARIANT Inv\nINVARIANT Range\nINVARIANT Odd\n' },
  { name: 'initial-predicate-values-other-part-holds', file: 'InitGen.tla', cfg: 'INIT Init2\nNEXT Stay\nINVARIANT Lim\nINVARIANT Pick\n' },
  { name: 'initial-predicate-invariant-instance', file: 'InitHeldInst.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n', also: ['InitHeldInner.tla'] },
  { name: 'initial-predicate-invariant-other-instance', file: 'InitHeldInst.tla', cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nINVARIANT Inv2\n', also: ['InitHeldInner.tla'] },
  // Functions of the state over intervals of numbers and their products, kept for a state by place, and
  // applied outside their domain (also one that changes with the state, and to a string).
  { name: 'function-of-the-state-dense', file: 'FnDense.tla', cfg: INV },
  { name: 'function-of-the-state-dense-outside', file: 'FnDense.tla', cfg: INV + 'INVARIANT Out\n' },
  { name: 'function-of-the-state-dense-outside-pair', file: 'FnDense.tla', cfg: INV + 'INVARIANT Out2\n' },
  { name: 'function-of-the-state-dense-outside-changing', file: 'FnDense.tla', cfg: INV + 'INVARIANT Out3\n' },
  { name: 'function-of-the-state-dense-outside-string', file: 'FnDense.tla', cfg: INV + 'INVARIANT Out4\n' },
  // A new state clears only the places given a value in the state before.
  { name: 'function-of-the-state-dense-reset', file: 'FnDenseReset.tla', cfg: INV },
  // A configuration that names no behaviour for a module with variables is refused; with INIT alone
  // the search has no action for the first state (review C2).
  ...Object.entries({ 'empty': '', 'invariant-only': 'INVARIANT Inv\n', 'init-only': 'INIT Init\n', 'init-invariant': 'INIT Init\nINVARIANT Inv\n' }).map(([n, cfg]) => ({ name: 'config-' + n, cfg, tla: m('NoBehavior', 'Naturals', "VARIABLE x\nInit == x = 0\nNext == x' = 1 - x\nInv == x = 5") })),
  // A keyword that may be given once given twice, CHECK_DEADLOCK with anything but TRUE or FALSE, and
  // a module name that is not closed with ] are errors in the configuration file (review C5). Without
  // the CHECK_DEADLOCK line the model deadlocks.
  ...Object.entries({
    'init-twice': 'INIT Init\nINIT Init2\nNEXT Next\n',
    'deadlock-twice': 'INIT Init\nNEXT Next\nCHECK_DEADLOCK TRUE\nCHECK_DEADLOCK FALSE\n',
    'deadlock-maybe': 'INIT Init\nNEXT Next\nCHECK_DEADLOCK maybe\n',
    'deadlock-lower-case': 'INIT Init\nNEXT Next\nCHECK_DEADLOCK true\n',
    'module-closer': 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\nCONSTANT c = [CfgWords) 3\n',
  }).map(([n, cfg]) => ({ name: 'config-' + n, cfg, tla: m('CfgWords', 'Naturals', "CONSTANT c\nVARIABLE x\nInit == x = 0\nInit2 == x = 1\nNext == x < 2 /\\ x' = x + 1") })),
  // An invariant, a constraint, an action constraint or a view with parameters is refused before the
  // search (review C6).
  ...Object.entries({ 'invariant': 'INVARIANT C', 'constraint': 'CONSTRAINT C', 'action-constraint': 'ACTION_CONSTRAINT C', 'view': 'VIEW C' }).map(([n, line]) => ({ name: 'config-parameters-' + n, cfg: `INIT Init\nNEXT Next\n${line}\n`, tla: m('CfgArity', 'Naturals', "VARIABLE x\nInit == x = 0\nNext == x' = (x + 1) % 4\nC(y) == x < 2") })),
  // An error that is caught (here by AssertError) leaves the depth of operator calls as it was: 7000 caught
  // errors, or 70 of them 100 calls deep, are not a recursion 6000 deep.
  ...Object.entries({
    'flat': ['F(n) == Assert(n < 0, "boom")', 7000, 'F(i)'],
    'deep': ['RECURSIVE Deep(_)\nDeep(n) == IF n = 0 THEN Assert(FALSE, "boom") ELSE Deep(n - 1)', 70, 'Deep(100)'],
  }).map(([n, [def, k, e]]) => ({ name: 'caught-error-call-depth-' + n, cfg: '', tla: m('CaughtDepth', 'TLC, TLCExt, Naturals', `${def}
ASSUME \\A i \\in 1..${k} : AssertError("The first argument of Assert evaluated to FALSE; the second argument was:\\n\\"boom\\"", ${e})`) })),
  // How often an action goes on, which is what "states generated" counts. `x' \in S` takes the elements of S
  // as TLC enumerates it: a UNION, a \cup and what is made from them piece by piece, an element that is in two
  // pieces twice, unless something made S an enumeration before. A function applied as a condition goes on
  // once, in however many ways it is TRUE (TLC since 2026-12-14), unless its body reads the next state.
  ...Object.entries({
    'union-initial': "a' = b /\\ b' = 0",
    'union-overlap': "a' \\in UNION {0..1, 0..2} /\\ b' = 0",
    'union-state': "a' \\in UNION {2..3, 0..(b + 2)} /\\ b' = 0",
    'union-of-enumerations': "a' \\in UNION {{0, 1}, {0, 1, b + 2}} /\\ b' = 0",
    'union-definition': "a' \\in U /\\ b' = 0",
    'union-let-used-before': "LET S == UNION {0..1, 0..(b + 2)} IN Cardinality(S) = 3 /\\ a' \\in S /\\ b' = 0",
    'union-exists': "\\E x \\in UNION {0..1, 0..2} : a' = x /\\ b' = 0",
    'union-tlceval': "a' \\in TLCEval(UNION {0..1, 0..2}) /\\ b' = 0",
    'union-nested': "a' \\in UNION {{1}, UNION {0..1, 0..2}} /\\ b' = 0",
    'union-nested-first': "a' \\in UNION {UNION {0..1, 0..2}, 0..1} /\\ b' = 0",
    'union-compared': "\\E S \\in {{7}, UNION {0..1, 0..2}} : a' \\in S /\\ b' = 0",
    'union-cup': "a' \\in ({1} \\cup UNION {0..1, 0..2}) /\\ b' = 0",
    'union-cap': "a' \\in ((UNION {0..1, 0..2}) \\cap {0, 1}) /\\ b' = 0",
    'union-diff': "a' \\in ((UNION {0..1, 0..2}) \\ {1}) /\\ b' = 0",
    'union-filter': "a' \\in {y \\in UNION {0..1, 0..2} : y > b} /\\ b' = 0",
    'union-functions': "a' \\in [0..1 -> UNION {0..1, 0..2}] /\\ b' = 0",
    'union-records': "a' \\in [q : UNION {0..1, 0..2}, r : {1}] /\\ b' = 0",
    'union-product': "a' \\in (UNION {0..1, 0..2}) \\X {1} /\\ b' = 0",
    'function-or': "F[0] /\\ a' = 1 /\\ b' = 0",
    'function-late': "a' = 1 /\\ F[b] /\\ b' = 0",
    'function-exists': "X[0] /\\ a' = 1 /\\ b' = 0",
    'function-recursive': "R[2] /\\ a' = 1 /\\ b' = 0",
    'function-let': "(LET G[n \\in 0..2] == a = n \\/ b = n IN G[0]) /\\ a' = 1 /\\ b' = 0",
    'function-literal': "[n \\in 0..2 |-> a = n \\/ b = n][0] /\\ a' = 1 /\\ b' = 0",
    'function-operator': "O(0) /\\ a' = 1 /\\ b' = 0",
    'function-assigns': "A[0] /\\ b' = 0",
    'function-assigns-recursive': "Q[1] /\\ b' = 0",
    'function-primed': "b' = 0 /\\ P[0] /\\ a' = 1",
    'function-except': "[W EXCEPT ![0] = FALSE][0] /\\ a' = 1 /\\ b' = 0",
  }).map(([n, next]) => ({ name: 'generated-' + n, cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('Generated', 'Naturals, FiniteSets, TLC', `VARIABLES a, b
U == UNION {0..1, 0..2}
F[n \\in 0..2] == a = n \\/ b = n
X[n \\in 0..2] == \\E z \\in b..2 : z >= n
R[n \\in 0..2] == IF n = 0 THEN a = 0 \\/ b = 0 ELSE R[n - 1] \\/ R[n - 1]
A[n \\in 0..2] == a' = n \\/ a' = 1
Q[n \\in 0..2] == IF n = 0 THEN a' = 1 \\/ a' = 2 ELSE Q[n - 1]
P[n \\in 0..2] == b' = n \\/ b' = 0
W[n \\in Nat] == a = n \\/ b = n
O(n) == F[n]
Init == ${n === 'union-initial' ? 'a \\in UNION {0..1, {0}}' : 'a = 0'} /\\ b = 0
Next == ${next}`) })),
  // [f EXCEPT ![k] = v] on a recursive function that is not enumerated: inside the body the name is still f,
  // whichever of the two is applied first.
  ...Object.entries({
    'except-first': ['x = g[3]', 'x = 6 /\\ f[3] = 6'],
    'function-first': ['x = f[3]', 'x = 6 /\\ g[3] = 6'],
    'invariant': ['x = 0', 'g[3] = 6 /\\ g[0] = 5 /\\ h[4] = 24 /\\ h[2] = 100 /\\ f[4] = 24'],
    'assume': ['x = 0', 'f[3] = 6', 'ASSUME g[3] = 6'],
  }).map(([n, [init, inv, extra = '']]) => ({ name: 'except-recursive-function-' + n, cfg: INV0, tla: m('ExceptRec', 'Naturals', `VARIABLE x
f[n \\in Nat] == IF n = 0 THEN 1 ELSE n * f[n - 1]
g == [f EXCEPT ![0] = 5]
h == [g EXCEPT ![2] = 100]
${extra}
Init == ${init}
Next == x' = x
Inv == ${inv}`) })),
  // A module that ends inside a string is a parse error (the configuration file is there so that it is read).
  { name: 'string-open-at-end-of-file', cfg: '', tla: '---- MODULE StrEof ----\nA == "abc' },
  { name: 'string-backslash-at-end-of-file', cfg: '', tla: '---- MODULE StrEof ----\nA == "abc\\' },
  { name: 'string-open-at-end-of-line', cfg: '', tla: '---- MODULE StrEof ----\nA == "abc\n====\n' },
  // Bound names without a set: a parse error in a function definition and in {e : ...}, and after a
  // bound with a set anywhere; alone in a quantifier they parse, and TLC refuses to evaluate them.
  ...Object.entries({
    'function-definition': ['f[x \\in {1}, y] == x', 'f[1, 1] = 1'],
    'function-definition-alone': ['f[x] == x', 'f[1] = 1'],
    'function-in-let': ['', 'LET g[x \\in {1}, y] == x IN g[1, 1] = 1'],
    'set-of-values': ['', '{x + y : x, y} = {1}'],
    'set-of-values-after-set': ['', '{x : x \\in {1}, y} = {1}'],
    'quantifier-after-set': ['', '\\A q \\in {1}, r : TRUE'],
    'quantifier': ['', '\\E q, r : q = r'],
    // (TAKE and PICK read their names as a quantifier does)
    'take-after-set': ['THEOREM T == \\A x, y : x = y\nPROOF <1>1. TAKE x \\in {1}, y\n<1>2. QED', 'TRUE'],
    'pick-after-set': ['THEOREM T == \\E x, y : x = y\nPROOF <1>1. PICK x \\in {1}, y : x = y OBVIOUS\n<1>2. QED', 'TRUE'],
    'take-and-pick': ['THEOREM T == \\A x, y : x = y\nPROOF <1>1. TAKE x, y\n<1>2. TAKE z, w \\in {1}, <<s, t>> \\in {<<1, 2>>}\n<1>3. PICK p, q : p = q OBVIOUS\n<1>4. PICK r \\in {1}, u \\in {2} : r = u OBVIOUS\n<1>5. QED', 'TRUE'],
    'with-set': ['f[x, y \\in {1}, <<z, w>> \\in {<<1, 2>>}] == x + w', 'f[1, 1, <<1, 2>>] = 3 /\\ {x + y : x, y \\in {1}} = {2} /\\ \\A q, r \\in {1}, <<s, t>> \\in {<<1, 2>>} : q + r = t'],
  }).map(([n, [def, inv]]) => ({ name: 'bound-without-set-' + n, cfg: INV0, tla: m('Bounds', 'Naturals', `VARIABLE v\n${def}\nInit == v = 0\nNext == v' = v\nInv == ${inv}`) })),
  // A node of a graph is a value, however it is written: the interval 1..x in the node set and the
  // same set written another way in an edge (the graph operators of the community modules).
  { name: 'graph-nodes-by-value', file: 'GraphNodes.tla', cfg: INV },
  { name: 'graph-nodes-by-value-undirected', file: 'UGraphNodes.tla', cfg: INV },
  // Without a next-state action TLC stops only at a state it has to expand: with no initial state, or
  // none inside the CONSTRAINT, there is none and the run ends without error, before any POSTCONDITION.
  ...Object.entries({
    'unsatisfiable-init': ['x = 0 /\\ x = 1', 'INIT Init\n'], 'constraint-excludes-init': ['x \\in 0..2', 'INIT Init\nCONSTRAINT C\n'], 'specification-unsatisfiable-init': ['x = 0 /\\ x = 1', 'SPECIFICATION Spec\n'],
    'unsatisfiable-init-postcondition': ['x = 0 /\\ x = 1', 'INIT Init\nPOSTCONDITION Post\n'], 'constraint-excludes-init-postcondition': ['x \\in 0..2', 'SPECIFICATION Spec\nCONSTRAINT C\nPOSTCONDITION Post\n'],
  }).map(([n, [init, cfg]]) => ({ name: 'config-no-next-' + n, cfg, tla: m('NoNext', 'Naturals', `VARIABLE x\nInit == ${init}\nSpec == Init\nC == x > 5\nPost == FALSE`) })),
  // Bags on functions that are not bags (`z` has a count of 0, `s` one that is not a number): TLC's BagIn
  // reads the count, BagUnion and BagOfAll keep a count they do not add to another, and BagCardinality and
  // (+) refuse the function. (-) is as lenient as it was.
  ...Object.entries({
    'values': ['b', `~BagIn(1, z) /\\ BagIn(2, z) /\\ ~BagIn(3, z) /\\ ~BagIn(2, s) /\\ CopiesIn(1, z) = 0 /\\ CopiesIn(2, s) = 0
  /\\ BagUnion({5}) = 5 /\\ BagUnion({z}) = z /\\ BagUnion({z, 3 :> 1}) = (1 :> 0 @@ 2 :> 2 @@ 3 :> 1) /\\ BagUnion({s, 2 :> 1}) = (1 :> "a" @@ 2 :> 1)
  /\\ BagUnion({z, 1 :> 3}) = (1 :> 3 @@ 2 :> 2) /\\ BagUnion({}) = <<>>
  /\\ BagOfAll(LAMBDA e : e + 1, z) = (2 :> 0 @@ 3 :> 2) /\\ BagOfAll(LAMBDA e : e, s) = s /\\ BagOfAll(LAMBDA e : e \\div 10, z @@ 3 :> 4) = (0 :> 6)
  /\\ z (-) (2 :> 1) = (2 :> 1) /\\ (b (+) (1 :> 1)) (-) z = (1 :> 1) /\\ BagCardinality(b (+) (2 :> 2)) = 2`],
    'bagin-count-not-a-number': ['b', 'BagIn(1, s)'],
    'copiesin-count-not-a-number': ['b', 'CopiesIn(1, s) = 0'],
    'cardinality-count-zero': ['b', 'BagCardinality(z) = 2'],
    'cardinality-count-not-a-number': ['b', 'BagCardinality(s) = 0'],
    'plus-first-count-zero': ['b', 'z (+) (1 :> 1) = (1 :> 1 @@ 2 :> 2)'],
    'plus-second-count-zero': ['b', '(1 :> 1) (+) z = (1 :> 1 @@ 2 :> 2)'],
    'plus-count-not-a-number': ['b', '(2 :> 1) (+) s = (2 :> 1)'],
    'union-counts-not-numbers': ['b', 'BagUnion({s, 1 :> "b"}) = <<>>'],
    'union-not-bags': ['b', 'BagUnion({5, 6}) = <<>>'],
    'of-all-count-not-a-number': ['b', 'BagOfAll(LAMBDA e : e \\div 10, s @@ 2 :> 1) = (0 :> 1)'],
    'of-all-overflow': ['b', 'BagOfAll(LAMBDA e : e \\div 10, 1 :> 2147483647 @@ 2 :> 3) = <<>>'],
    // (in the next-state relation: the paths that add one element to a variable)
    'plus-one-in-step': ['IF c < 2 THEN b (+) SetToBag({c}) ELSE z (+) SetToBag({c})', 'TRUE'],
    'plus-one-absent-in-step': ['IF c < 2 THEN b (+) SetToBag({c}) ELSE z (+) SetToBag({7})', 'TRUE'],
    'plus-variable-in-step': ['(IF c < 2 THEN b ELSE [e \\in DOMAIN b |-> 0]) (+) SetToBag({1})', 'TRUE'],
    // (a refusal of the module ends the search with 255, a failed cast in its Java method with 75)
    'cardinality-in-step': ['IF c < 2 THEN b ELSE <<BagCardinality(z)>>', 'TRUE'],
    'cardinality-of-number-in-step': ['IF c < 2 THEN b ELSE <<BagCardinality(c)>>', 'TRUE'],
    'bagin-in-step': ['IF c < 2 THEN b ELSE <<BagIn(1, s)>>', 'TRUE'],
    'copiesin-in-step': ['IF c < 2 THEN b ELSE <<CopiesIn(1, s)>>', 'TRUE'],
    'union-in-step': ['IF c < 2 THEN b ELSE BagUnion({s, 1 :> "b"})', 'TRUE'],
    'union-not-bags-in-step': ['IF c < 2 THEN b ELSE BagUnion({5, 6})', 'TRUE'],
    'of-all-in-step': ['IF c < 2 THEN b ELSE BagOfAll(LAMBDA e : e \\div 10, s @@ 2 :> 1)', 'TRUE'],
  }).map(([n, [next, inv]]) => ({ name: 'bags-not-a-bag-' + n, cfg: INV, tla: m('NotABag', 'Naturals, Bags, TLC', `VARIABLES b, c
z == 1 :> 0 @@ 2 :> 2
s == 1 :> "a"
Init == b = <<>> /\\ c = 0
Next == c < 3 /\\ c' = c + 1 /\\ b' = ${next}
Inv == ${inv}`) })),
  // BagIn of a variable is a read of its own kind for the step cache (whether the element is in the bag):
  // it must say what BagIn says, also for the states whose function is not a bag. A step computed for a
  // proper bag was reused for a count of 0, and for a count that is not a number, which TLC refuses.
  ...Object.entries({
    'count-zero': ['{<<1>>, <<0>>, <<>>, <<1, 0>>, <<0, 2>>, 1 :> 2 @@ 3 :> 1, 2 :> 1, 2 :> 0}', 'IF BagIn(1, b) THEN c + 1 ELSE IF BagIn(2, b) THEN c + 3 ELSE c + 4', 'b'],
    'count-zero-in-record': ['{[p |-> 1], [p |-> 0], [q |-> 1], [p |-> 2, q |-> 0]}', 'IF BagIn("p", b) THEN c + 1 ELSE c + 4', 'b'],
    'count-not-a-number': ['{[p |-> 1], [p |-> 0], [q |-> 1]}', 'IF BagIn("p", b) THEN c + 1 ELSE c + 4', 'IF c = 5 THEN [b EXCEPT !.p = "x"] ELSE b'],
  }).map(([n, [init, next, bag]]) => ({ name: 'bagin-of-a-variable-' + n, cfg: INV, tla: m('BagInVar', 'Naturals, Bags, TLC', `VARIABLES b, c
Init == c = 0 /\\ b \\in ${init}
Next == c < 9 /\\ c' = (${next}) /\\ b' = ${bag}
Inv == TRUE`) })),
  // Tail and SubSeq of a string: a string is a sequence of characters there, with the bounds of one.
  ...Object.entries({
    'values': ['x', `Tail("abc") = "bc" /\\ Tail("a") = "" /\\ SubSeq("abc", 2, 3) = "bc" /\\ SubSeq("abc", 1, 1) = "a" /\\ SubSeq("abc", 3, 2) = ""
  /\\ SubSeq("abc", 5, 2) = "" /\\ SubSeq("", 1, 0) = "" /\\ SubSeq(<<1, 2>>, 3, 2) = <<>> /\\ SubSeq(<<1, 2>>, 2, 2) = <<2>>`],
    'tail-empty': ['x', 'Tail("") = ""'],
    'subseq-from-zero': ['x', 'SubSeq("abc", 0, 2) = "ab"'],
    'subseq-past-the-end': ['x', 'SubSeq("abc", 1, 4) = "abc"'],
    'subseq-after-the-end': ['x', 'SubSeq("abc", 4, 4) = ""'],
    'subseq-of-empty': ['x', 'SubSeq("", 1, 1) = ""'],
    'tail-in-step': ['IF x = "" THEN x ELSE Tail(x)', 'TRUE'],
    'tail-empty-in-step': ['Tail(x)', 'TRUE'],
    'subseq-in-step': ['SubSeq(x, 2, Len(x) + 1)', 'TRUE'],
  }).map(([n, [next, inv]]) => ({ name: 'sequences-on-strings-' + n, cfg: INV, tla: m('SeqStr', 'Naturals, Sequences', `VARIABLE x
Init == x = "abc"
Next == x' = ${next}
Inv == ${inv}`) })),
  // AssertError compares the whole message of TLC's error. Where TLC's evaluator fails on an expression
  // the message ends with a line that says where the expression is (a failed CHOOSE, also one in the
  // definition of a community module's operator); the error of a module's operator has no such line.
  ...Object.entries({
    'choose': ['Attempted to compute the value of an expression of form\\nCHOOSE x \\\\in S: P, but no element of S satisfied P.\\nline 3, col 6 to line 3, col 27 of module AssertErr', 'E'],
    'choose-without-location': ['Attempted to compute the value of an expression of form\\nCHOOSE x \\\\in S: P, but no element of S satisfied P.', 'E'],
    'choose-other-location': ['Attempted to compute the value of an expression of form\\nCHOOSE x \\\\in S: P, but no element of S satisfied P.\\nline 3, col 1 to line 3, col 27 of module AssertErr', 'E'],
    'choose-unbounded': ['TLC attempted to evaluate an unbounded CHOOSE.\\nMake sure that the expression is of form CHOOSE x \\\\in S: P(x).\\nline 4, col 6 to line 4, col 21 of module AssertErr', 'U'],
    'choose-unbounded-without-location': ['TLC attempted to evaluate an unbounded CHOOSE.\\nMake sure that the expression is of form CHOOSE x \\\\in S: P(x).', 'U'],
    'choose-in-module': ['Attempted to compute the value of an expression of form\\nCHOOSE x \\\\in S: P, but no element of S satisfied P.\\nline 163, col 26 to line 164, col 64 of module FiniteSetsExt', 'ChooseUnique({2, 3}, LAMBDA y : TRUE)'],
    'max-of-empty-set': ['Attempted to compute the value of an expression of form\\nCHOOSE x \\\\in S: P, but no element of S satisfied P.\\nline 121, col 11 to line 121, col 46 of module FiniteSetsExt', 'Max({})'],
    'min-of-empty-set': ['Attempted to compute the value of an expression of form\\nCHOOSE x \\\\in S: P, but no element of S satisfied P.\\nline 122, col 11 to line 122, col 46 of module FiniteSetsExt', 'Min({})'],
    'max-without-location': ['Attempted to compute the value of an expression of form\\nCHOOSE x \\\\in S: P, but no element of S satisfied P.', 'Max({})'],
    'module-operator': ['Attempted to apply Head to the empty sequence.', 'Head(<<>>)'],
    'no-error': ['x', '1'],
  }).map(([n, [message, e]]) => ({ name: 'assert-error-' + n, cfg: 'INIT Init\nNEXT Next\n', tla: m('AssertErr', 'Naturals, Sequences, TLC, TLCExt, FiniteSetsExt', `E == CHOOSE x \\in {} : TRUE
U == CHOOSE x : x = 1
VARIABLE v
Init == v = 0
Next == v' = v
ASSUME AssertError("${message}", ${e})`) })),
  // the same message where it ends a search: in the invariant of the initial state, and in a step
  { name: 'choose-none-in-invariant', cfg: INV, tla: m('ChooseNone', 'Naturals', "VARIABLE v\nInit == v = 0\nNext == v < 3 /\\ v' = v + 1\nInv == (CHOOSE x \\in {} : TRUE) = v") },
  { name: 'choose-none-in-step', cfg: INV, tla: m('ChooseNone', 'Naturals', "VARIABLE v\nInit == v = 0\nNext == v' = IF v < 2 THEN v + 1 ELSE CHOOSE x \\in 1..v : x > v\nInv == TRUE") },
  // the sets of [a : S, b : T] are evaluated in the order written, not in the order of the field names
  // (`zb` is the older string here)
  { name: 'record-set-evaluated-as-written', cfg: INV, tla: m('RecSetOrder', 'Naturals, TLC', `VARIABLE x
Early == [zb |-> 1]
Init == /\\ [za : IF TLCSet(1, 1) THEN {1} ELSE {}, zb : IF TLCSet(1, 2) THEN {1} ELSE {}] # {}
        /\\ x = TLCGet(1)
Next == x' = x
Inv == x = 2`) },
  // A module that ends where any word may stand as a field name (after `x.`, after the comma of a record or
  // of a set of records, in an EXCEPT path) is a parse error.
  ...Object.entries({ 'field': 'x.', 'record': '[a |-> 1,', 'record-set': '[a : {1},', 'except-path': '[x EXCEPT !.', 'except-second-path': '[x EXCEPT !.a = 1, !.' }).map(([n, e]) => ({ name: 'end-of-file-at-field-name-' + n, cfg: '', tla: `---- MODULE Trunc ----\nVARIABLE x\nA == ${e}` })),
  // Names and \in after a brace or a bracket, read as SANY reads them: what follows \in is the set of
  // `{x \in S : P}`, or the whole right-hand side of a first element `x \in S` (also below an operator that
  // binds less than \in); after a bracket only a function constructor may follow. (test/cli.test.ts has the
  // time for forty such braces one in another.)
  ...Object.entries({
    'nested': '{b \\in {b \\in {b \\in {b}}}} = {TRUE}',
    'element': '{a \\in {{1}}} = {TRUE} /\\ {a \\in {{1}}, a \\in {{2}}} = BOOLEAN /\\ {a \\in {{2}} \\cup {{1}}} = {TRUE}',
    'subset': '{y \\in {1, 2} : y > 1} = {2} /\\ {<<y, z>> \\in {1, 2} \\X {3} : y > 1} = {<<2, 3>>} /\\ {y \\in {z \\in {1, 2} : z > 1} : TRUE} = {2}',
    'element-and': '{b \\in BOOLEAN /\\ TRUE} = {TRUE}',
    'element-equals': '{b \\in {TRUE} = TRUE} = {TRUE}',
    'function-set': '[a \\in {{1}} -> {1}] = {}',
    'action': '[a \\in BOOLEAN]_v',
    'function': '[y \\in {1, 2} |-> y] = <<1, 2>> /\\ [y, z \\in {1} |-> y][1, 1] = 1 /\\ [<<y, z>> \\in {1} \\X {2}, w \\in {3} |-> z][<<1, 2>>, 3] = 2',
  }).map(([n, inv]) => ({ name: 'names-and-in-' + n, cfg: INV0, tla: m('NamesIn', 'Naturals', `VARIABLE v\na == {1}\nb == TRUE\nInit == v = 0\nNext == v' = v\nInv == ${inv}`) })),
  // The statement of a theorem is an expression like another: an unknown name or a wrong number of
  // arguments in it is an error, with a name before it or without. (What stands in an ASSUME ... PROVE or in a
  // proof is not looked at, so a statement that names a part of one, `T!1`, is let through.)
  ...Object.entries({
    'unknown': 'THEOREM Foo = 1',
    'named-unknown': 'THEOREM T == Foo = 1',
    'lemma-unknown': 'LEMMA T == Foo',
    'arguments': 'THEOREM Op(1, 2) = 1',
    'named-arguments': 'THEOREM T == Op = 1',
    'later-name': 'THEOREM Later = 1\nLater == 1',
    'part-of-assume-prove': 'THEOREM T == ASSUME Inv, Op(1) = 1 PROVE Op(2) = 2\nTHEOREM T!1 => T!3\nTHEOREM T2 == T!3!1 = 2',
    'accepted': 'THEOREM T1 == Op(1) = 1\nTHEOREM Op(2) = 2 /\\ T1\nTHEOREM T2 == ASSUME NEW c \\in Nat PROVE Op(c) = c\nPROOF <1>1. Op(c) = c BY DEF Op\n<1>2. QED BY <1>1\nCOROLLARY T1 => Inv OBVIOUS\nPROPOSITION Spec == [][v\' = v]_v',
  }).map(([n, thm]) => ({ name: 'theorem-statement-' + n, cfg: INV0, tla: m('Thm', 'Naturals', `VARIABLE v\nOp(a) == a\nInit == v = 0\nNext == v' = v\nInv == v = 0\n${thm}`) })),
  // The set on the right of \in is evaluated once when it is a closed constant (`Evaluator::member_set`).
  // The sets here are not, or are but must still give TLC's answer: one kept from the first evaluation
  // where it depends on a bound variable, a parameter, a LET definition, the state, what an instance
  // substitutes or an operator with an effect changes the verdict or the counts.
  ...Object.entries({
    'quantifier': 'Inv == \\A i \\in 0..5 : (x \\in 0..i) = (x <= i)',
    'exists': 'Inv == (\\E i \\in 0..2 : x \\notin 0..i) = (x > 0)',
    'function': 'Inv == [i \\in 0..5 |-> x \\in 0..i] = [i \\in 0..5 |-> x <= i]',
    'set-filter': 'Inv == {i \\in 0..5 : x \\in 0..i} = x..5',
    'set-map': 'Inv == {<<i, x \\in 0..i>> : i \\in 0..5} = {<<i, x <= i>> : i \\in 0..5}',
    'choose': 'Inv == (CHOOSE i \\in 0..5 : x \\in i..i) = x',
    'parameter': 'Up(n) == x \\in 0..n\nInv == \\A i \\in 0..5 : Up(i) = (x <= i)',
    'set-parameter': 'In(S) == x \\in S \\cup {}\nInv == In(0..5) /\\ ~In(6..9) /\\ In({x})',
    'lambda': 'Ap(F(_), v) == F(v)\nInv == \\A i \\in 0..5 : Ap(LAMBDA n : x \\in 0..n, i) = (x <= i)',
    'recursive-parameter': 'RECURSIVE Cnt(_)\nCnt(n) == IF n = 0 THEN 0 ELSE (IF x \\in 1..n THEN 1 ELSE 0) + Cnt(n - 1)\nInv == Cnt(5) = IF x = 0 THEN 0 ELSE 6 - x',
    'recursive-function': 'f[n \\in 0..5] == IF n = 0 THEN 0 ELSE (IF x \\in 1..n THEN 1 ELSE 0) + f[n - 1]\nInv == f[5] = IF x = 0 THEN 0 ELSE 6 - x',
    'let': 'Inv == LET n == x + 1 IN x \\in 0..n /\\ (n + 1) \\notin 0..n',
    'let-of-bound': 'Inv == \\A i \\in 0..5 : LET n == i IN (x \\in 0..n) = (x <= i)',
    'let-operator': 'Inv == LET S(k) == 0..k IN \\A i \\in 0..5 : (x \\in S(i)) = (x <= i)',
    'let-inside': 'Inv == \\A i \\in 0..5 : (x \\in (LET n == i + 1 IN 0..n)) = (x <= i + 1)',
    'state': 'Inv == x \\in 0..x /\\ (x + 1) \\notin 0..x',
    'state-in-definition': 'S == 0..x\nT == S \\cup {7}\nInv == x \\in T /\\ (x + 1) \\notin T \\ {7}',
    'primed': ["Inv == TRUE", "x < 5 /\\ x' = x + 1 /\\ x \\in 0..(x' - 1) /\\ x' \\notin 0..(x' - 1)"],
    'in-action': ["Inv == x <= 5", "\\E i \\in 1..3 : x \\in 0..i /\\ x' = x + i"],
    'register': ['ASSUME TLCSet(1, 0)\nInv == x \\in 0..TLCGet(1)', "x < 5 /\\ x' = x + 1 /\\ TLCSet(1, x + 1)"],
    'effect-in-definition': ['G == TLCGet(1)\nP == IF PrintT("definition") THEN 5 ELSE 0\nInv == x \\in 0..G \\cup {} /\\ x \\in 0..P \\cup {}', "x < 5 /\\ x' = x + 1 /\\ TLCSet(1, x + 1)", 'x = 0 /\\ TLCSet(1, 0)'],
    'printt': 'Inv == x \\in (IF PrintT("evaluated") THEN 0..5 ELSE {})',
    'random': 'Inv == x \\in 0..RandomElement({5, 6})',
    // closed constants: kept, and the answer is the same
    'constant-holds': 'K == 0..3\nInv == x \\in {k + 10 : k \\in 0..2} \\cup K \\cup (LET n == 5 IN 4..n)',
    'constant-violated': 'Inv == x \\in 0..3 \\cup {7}',
    'constant-notin': 'Inv == x \\notin 6..9 \\cup {k \\in 0..9 : k > 7}',
    'constant-fails': 'Inv == x < 3 \\/ x \\in 0..5 \\cup {CHOOSE k \\in {} : TRUE}',
    'constant-filter': 'Inv == x \\in {k \\in 0..9 : k < 6} /\\ {x} \\in {s \\in SUBSET (0..5) : s # {}}',
  }).map(([n, b]) => [n, typeof b === 'string' ? [b] : b]).map(([n, [inv, next = "x < 5 /\\ x' = x + 1", init = 'x = 0']]) => ({ name: 'member-set-' + n, cfg: INV,
    tla: m('MemberSet', 'Naturals, TLC', `VARIABLE x\nInit == ${init}\nNext == ${next}\n${inv}`) })),
  // a declared constant: of the configuration, replaced by a definition, and what each of two instances
  // substitutes for it; a variable of the instance that stands for an expression on the state
  { name: 'member-set-declared-constant', cfg: INV + 'CONSTANT N = 5\n', tla: m('MemberSet', 'Naturals', "CONSTANT N\nVARIABLE x\nInit == x = 0\nNext == x < 5 /\\ x' = x + 1\nInv == x \\in 0..N /\\ (x + 6) \\notin 0..N") },
  { name: 'member-set-replaced-constant', cfg: INV + 'CONSTANT N <- Lim\n', tla: m('MemberSet', 'Naturals', "CONSTANT N\nVARIABLE x\nLim == 4\nInit == x = 0\nNext == x < 5 /\\ x' = x + 1\nInv == x \\in 0..N") },
  ...Object.entries({ '': 'A!Ok /\\ (B!Ok = (x <= 2))', '-definition': 'A!OkDef /\\ (B!OkDef = (x <= 2))', '-order': '(B!Ok = (x <= 2)) /\\ A!Ok', '-variable': 'A!OkVar /\\ ~B!OkVar' })
    .map(([n, inv]) => ({ name: 'member-set-instance' + n, cfg: INV, also: ['MemberSetInner.tla'],
      tla: m('MemberSet', 'Naturals', `VARIABLE x\nA == INSTANCE MemberSetInner WITH N <- 5, v <- x\nB == INSTANCE MemberSetInner WITH N <- 2, v <- x - 1\nInit == x = 0\nNext == x < 5 /\\ x' = x + 1\nInv == ${inv}`) })),
  // a definition of constant level that reads a register (`T`) where the set leaves it to be evaluated
  // later, in a lazy filter that is an element: nothing is read when the set is made, and the filter
  // keeps what it finds the first time, so the set is not kept
  ...Object.entries({
    'in-set': '{{x}} \\in {{s \\in SUBSET (0..5) : s = {T}}} \\cup {}',
    'in-tuple': '<<{{x}}>> \\in {<<{s \\in SUBSET (0..5) : s = {T}}>>} \\cup {}',
    'in-set-map': '{{x}} \\in {{s \\in SUBSET (0..5) : s = {T + j}} : j \\in {0}}',
    'in-product': '<<{{x}}, 1>> \\in {{s \\in SUBSET (0..5) : s = {T}}} \\X {1}',
    'in-records': '[a |-> {{x}}] \\in [a : {{s \\in SUBSET (0..5) : s = {T}}}]',
    'level': '{{x + 1}} \\in {{s \\in SUBSET (0..6) : s = {TLCGet("level")}}} \\cup {}',
    'level-in-definition': '{{x + 1}} \\in {{s \\in SUBSET (0..6) : s = {L}}} \\cup {}',
  }).map(([n, inv]) => ({ name: 'member-set-delayed-' + n, cfg: INV,
    tla: m('MemberSet', 'Naturals, TLC', `VARIABLE x\nT == TLCGet(1)\nL == TLCGet("level")\nInit == x = 0 /\\ TLCSet(1, 0)\nNext == x < 5 /\\ x' = x + 1 /\\ TLCSet(1, x + 1)\nInv == ${inv}`) })),
  // the same for the set of an `x \in S` that assigns `x` in the initial predicate (`Evaluator::init_set`),
  // which is kept for the enumeration: the register differs from one value of `y` to the next
  ...Object.entries({
    'definition': ['{T}', 'x = y'],
    'in-definition': ['U', 'x = y'],
    'interval': ['T..T', 'x = y'],
    'filter': ['{k \\in 0..2 : k = T}', 'x = y'],
    'set-map': ['{k + T : k \\in {0}}', 'x = y'],
    'let': ['LET n == T IN {n}', 'x = y'],
    'lazy-filter': ['{s \\in SUBSET (0..2) : s = {T}}', 'x = {y}'],
    'lazy-filter-in-set': ['{{s \\in SUBSET (0..2) : s = {T}}}', 'x = {{y}}'],
    'lazy-filter-in-records': ['[a : {{s \\in SUBSET (0..2) : s = {T}}}]', 'x = [a |-> {{y}}]'],
  }).map(([n, [set, inv]]) => ({ name: 'init-set-register-' + n, cfg: INV,
    tla: m('InitSet', 'Naturals, TLC', `VARIABLES x, y\nT == TLCGet(1)\nU == {T}\nInit == y \\in 0..2 /\\ TLCSet(1, y) /\\ x \\in ${set}\nNext == UNCHANGED <<x, y>>\nInv == ${inv}`) })),
  // the same where the value is kept by a definition (`def.cache`) or by a LET definition that is a closed
  // constant (`cval`): making it reads nothing, what is left in it to evaluate later reads the register
  // (a lazy filter keeps its elements once they are asked for, as by `=`; `\in` alone evaluates its test)
  ...Object.entries({
    'in-set': ['G == {F}', '{{x}} \\in G'],
    'filter': ['G == F', 'G = {{x}}'],
    'filter-member': ['G == F', '{x} \\in G'],
    'in-tuple': ['G == <<F, 1>>', 'G = <<{{x}}, 1>>'],
    'in-record': ['G == [a |-> F]', 'G.a = {{x}}'],
    'in-function': ['G == [i \\in {0} |-> F]', 'G[0] = {{x}}'],
    'in-set-of-sets': ['G == {{F}, {}}', '{{{x}}} \\in G'],
    'union': ['G == {F} \\cup {}', '{{x}} \\in G'],
    'function': ['G == [n \\in Nat |-> n + T]', 'G[1] = x + 1'],
    'function-in-set': ['G == {[n \\in Nat |-> n + T]}', '\\A f \\in G : f[1] = x + 1'],
    'recursive-function': ['G[n \\in Nat] == IF n = 0 THEN T ELSE G[n - 1]', 'G[2] = x'],
    'level': ['G == {{s \\in SUBSET (0..6) : s = {TLCGet("level")}}}', '{{x + 1}} \\in G'],
  }).flatMap(([n, [g, inv]]) => [
    { name: 'kept-delayed-definition-' + n, cfg: INV,
      tla: m('KeptDelayed', 'Naturals, TLC', `VARIABLE x\nT == TLCGet(1)\nF == {s \\in SUBSET (0..5) : s = {T}}\n${g}\nInit == x = 0 /\\ TLCSet(1, 0)\nNext == x < 5 /\\ x' = x + 1 /\\ TLCSet(1, x + 1)\nInv == ${inv}`) },
    { name: 'kept-delayed-let-' + n, cfg: INV,
      tla: m('KeptDelayed', 'Naturals, TLC', `VARIABLE x\nT == TLCGet(1)\nInit == x = 0 /\\ TLCSet(1, 0)\nNext == x < 5 /\\ x' = x + 1 /\\ TLCSet(1, x + 1)\nInv == LET F == {s \\in SUBSET (0..5) : s = {T}}\n           ${g}\n       IN ${inv}`) },
  ]),
  // TLC evaluates a definition that reaches TLCGet at each use, whether or not it reads the register:
  // it prints in each of the 4 states (test/cli.test.ts counts the lines)
  { name: 'kept-delayed-printt', cfg: INV,
    tla: m('KeptDelayed', 'Naturals, TLC', `VARIABLE x\nT == TLCGet(1)\nD == PrintT("evaluated") /\\ (FALSE => T = 0)\nInit == x = 0\nNext == x < 3 /\\ x' = x + 1\nInv == D`) },
  // the ways a definition reaches the operator (`compile::reads_tlc_state`): through a parameter, an
  // operator argument, a definition the configuration puts in place of another, Trace, a recursive
  // operator; and such a definition used by an action or by a constraint
  ...Object.entries({
    'parameter': ['Tp(i) == TLCGet(i)', 'Tp(1)'],
    'argument': ['Ap(H(_)) == H(1)', 'Ap(TLCGet)'],
    'lambda': ['Ap(H(_)) == H(1)', 'Ap(LAMBDA i : TLCGet(i))'],
    'replaced': ['T0 == 0', 'T0', 'CONSTANT T0 <- T\n'],
    'trace': ['', 'Len(Trace) - 1'],
    'recursive-operator': ['RECURSIVE Rr(_)\nRr(n) == IF n = 0 THEN TLCGet(1) ELSE Rr(n - 1)', 'Rr(2)'],
    'action': ['', 'T', '', "x < 5 /\\ {{x}} \\in G /\\ x' = x + 1 /\\ TLCSet(1, x + 1)", 'x <= 5'],
    'constraint': ['', 'T', 'CONSTRAINT Con\n', undefined, 'x <= 5\nCon == {{x}} \\in G'],
  }).map(([n, [d, e, cfg = '', next = "x < 5 /\\ x' = x + 1 /\\ TLCSet(1, x + 1)", inv = '{{x}} \\in G']]) => ({ name: 'kept-delayed-reach-' + n, cfg: INV + cfg,
    tla: m('KeptDelayed', 'Naturals, Sequences, TLC, TLCExt', `VARIABLE x\nT == TLCGet(1)\n${d}\nG == {{s \\in SUBSET (0..5) : s = {${e}}}}\nInit == x = 0 /\\ TLCSet(1, 0)\nNext == ${next}\nInv == ${inv}`) })),
  // A compiled plan takes the set the tree-walker keeps (the `\in` of `compile.rs`): the forms a plan
  // treats on its own (a record looked for without being made, a guard of an action), a set that is
  // not kept and one whose evaluation or whose search fails
  ...Object.entries({
    'record': 'Inv == [a |-> x, b |-> x] \\in [a : 0..5, b : 0..3 \\cup {4, 5}]',
    'record-violated': 'Inv == [a |-> x] \\in [a : 0..3]',
    'record-notin': 'Inv == [a |-> x + 6] \\notin [a : 0..5]',
    'function-set': 'Inv == [i \\in 0..1 |-> x] \\in [0..1 -> 0..5]',
    'definition': 'K == [a : 0..5]\nInv == [a |-> x] \\in K /\\ x \\in UNION {0..2, 3..5}',
    'if': 'Inv == x \\in IF 1 = 1 THEN 0..5 ELSE {}',
    'guard': ['Inv == x <= 3', "x \\in 0..2 \\cup {} /\\ x' = x + 1"],
    'guard-quantified': ['Inv == x <= 6', "\\E i \\in 1..2 : x \\in 0..4 \\cup {} /\\ i \\in 1..2 \\cup {} /\\ x' = x + i"],
    'not-kept': 'Inv == {x} \\in {s \\in SUBSET (0..5) : s # {}} /\\ {x} \\in {{s \\in SUBSET (0..5) : s # {}}} \\cup SUBSET (0..5)',
    'fails': 'Inv == x < 3 \\/ x \\in {5 - (CHOOSE j \\in {} : TRUE) : k \\in 0..1}',
    'search-fails': 'Inv == x < 3 \\/ x \\in {"a", "b"} \\cup {}',
  }).map(([n, b]) => [n, typeof b === 'string' ? [b] : b]).map(([n, [inv, next = "x < 5 /\\ x' = x + 1"]]) => ({ name: 'member-set-plan-' + n, cfg: INV,
    tla: m('MemberSet', 'Naturals', `VARIABLE x\nInit == x = 0\nNext == ${next}\n${inv}`) })),
  // `x = <<>>` and `x # <<>>` in compiled code, which asks a sequence whether it is empty: a function
  // with no argument is equal to <<>>, a record and a function over {0} are not, and a set, a string
  // or a number is not compared with it (the value is in a variable, so that it is compared when the
  // action runs, and in a definition)
  ...['seq', 'set', 'str', 'rec', 'fcn', 'num'].map(k => ({ name: 'empty-seq-eq-' + k, file: 'EmptySeqEq.tla',
    cfg: `SPECIFICATION Spec\nCONSTANT Kind = "${k}"\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n` })),
  // the conditions an action starts with, tested before its plan runs (`Quick` of `compile.rs`): Odd is
  // one test of `o`, a value of the kind named: TLC answers, or refuses to compare, or `o` has no such part
  ...Object.entries({
    Str: ['num', 'str', 'model', 'seq'], NotStr: ['str', 'set', 'true'], Num: ['num', 'str', 'seq1'], True: ['true', 'false', 'num'],
    Bool: ['true', 'false', 'num', 'str'], Not: ['true', 'false', 'set'], In: ['set', 'both', 'none', 'num', 'seq1'], NotIn: ['set', 'both', 'rec'],
    Field: ['rec', 'rec2', 'num', 'fcn'], Head: ['seq1', 'seq', 'fcn', 'num'], Elem: ['fcn', 'seq1', 'seq', 'rec'], Model: ['model', 'num', 'str'],
    Const: ['str', 'num', 'model'], Def: ['both', 'set', 'num', 'seq1'], NoElems: ['set', 'none', 'num', 'seq'], NoItems: ['seq', 'seq1', 'set'],
    After: ['num', 'str'], Later: ['false', 'true', 'num'],
  }).flatMap(([odd, kinds]) => kinds.map(k => ({ name: `quick-test-${odd}-${k}`, file: 'QuickTests.tla',
    cfg: `SPECIFICATION Spec\nCONSTANTS Kind = "${k}" a = a\nCONSTANT Odd <- Odd${odd}\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n` }))),
  // a string compared in the first condition of an action, directly, through a definition or a LET,
  // or after a condition that holds or does not (CHOOSE takes the string TLC read first)
  ...Object.entries({
    argument: 'Is(s, "zz")', condition: 's = "zz"', 'let': 'LET t == s IN t = "zz"', later: 'x < 9 /\\ Is(s, "zz")', unmet: 'x = 9 /\\ Is(s, "zz")',
    'not-argument': '~Is(s, "zz")',
  }).map(([n, c]) => ({ name: 'quick-test-string-' + n, cfg: INV,
    tla: m('QuickStr', 'Naturals', `VARIABLES x, s\nIs(v, t) == v = t\nInit == x = 0 /\\ s = "mm"\nNext == \\/ ${c} /\\ x' = 5 /\\ s' = s\n        \\/ x < 2 /\\ x' = x + 1 /\\ s' = CHOOSE t \\in {"zz", "yy", "aa", "mm"} : t # s\n        \\/ s = "yy" /\\ x < 4 /\\ x' = x + 2 /\\ s' = "aa"\nInv == x <= 5`) })),
  // conditions on a variable of an instantiated module, which stands for an expression of this one
  ...Object.entries({
    variable: ['y', "\\/ I!Step /\\ z' = z\n        \\/ z < 2 /\\ I!Back /\\ z' = z + 1"],
    expression: ['y + z', "\\/ I!Zero /\\ y' = 1 /\\ z' = z\n        \\/ ~I!Zero /\\ z < 2 /\\ z' = z + 1 /\\ y' = y\n        \\/ I!Zero"],
  }).map(([n, [e, next]]) => ({ name: 'quick-test-substituted-' + n, cfg: INV, also: ['QuickInner.tla'],
    tla: m('QuickOuter', 'Naturals', `VARIABLES y, z\nI == INSTANCE QuickInner WITH v <- ${e}\nInit == y = 0 /\\ z = 0\nNext == ${next}\nInv == z <= 2`) })),
  // The step cache keys a unit on whether a value is in a variable (`c \in var`, `BagIn(c, var)`): what
  // was noted while the variable held a set says nothing once it holds a tuple, a record or a function,
  // where `\in` is an error, nor does what was noted of a bag once it holds a set, which BagIn refuses
  // (a tuple of counts is a bag)
  ...Object.entries({
    'set-then-tuple': ['Naturals', '<< {}, {1}, {3}, {}, {1}, <<1>> >>', '2 \\in o'],
    'set-then-record': ['Naturals', '<< {}, {1}, {3}, {}, {1}, [a |-> 1] >>', '2 \\in o'],
    'set-then-function': ['Naturals', '<< {2}, {1}, {2}, {}, {2}, [i \\in {2, 3} |-> 1] >>', '2 \\in o'],
    'bag-then-set': ['Naturals, Bags', '<< SetToBag({1}), SetToBag({2}), SetToBag({1}), SetToBag({2}), SetToBag({1}), {2} >>', 'BagIn(2, o)'],
    'bag-then-set-without': ['Naturals, Bags', '<< SetToBag({1}), SetToBag({3}), SetToBag({1}), SetToBag({3}), SetToBag({1}), {3} >>', 'BagIn(2, o)'],
    'bag-then-tuple': ['Naturals, Bags', '<< SetToBag({1}), SetToBag({3}), SetToBag({1}), SetToBag({3}), SetToBag({1}), <<1, 1>> >>', 'BagIn(2, o)'],
  }).map(([n, [ext, vals, guard]]) => ({ name: 'member-read-' + n, cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n',
    tla: m('MemberRead', ext, `VARIABLES o, x, h\nVals == ${vals}\nInit == o = Vals[1] /\\ x = 1 /\\ h = 0
Next == \\/ x < 6 /\\ x' = x + 1 /\\ o' = Vals[x + 1] /\\ h' = h\n        \\/ ${guard} /\\ h' = 1 /\\ UNCHANGED <<o, x>>`) })),
  // A record looked for in a set of records by the step cache (`hashcons::in_regular`: by its node,
  // where no comparison of the record with an element can fail): sets and records for which TLC's
  // search fails, by a field of another kind under the same names (in an element, in the record
  // looked for), typed model values of two types, an element that is no record, a field that is no
  // scalar (two tuples of which only the record looked for has a string where the other has a number);
  // and records with a model value where another has a number, which TLC compares
  ...Object.entries({
    'same-kinds': ['[t |-> "p", n |-> 1], [t |-> "q"], [t |-> "p", n |-> 3], [t |-> "q", m |-> a], [t |-> "p", n |-> 2], [t |-> "r", m |-> b]', '[t |-> "p", n |-> 2]', '[t |-> "q", m |-> b]'],
    'element-of-another-kind': ['[k |-> 1, t |-> "a"], [q |-> 1], [k |-> 5, t |-> 7]', '[k |-> 1, t |-> 3]', '[q |-> 2]'],
    'element-of-another-kind-later': ['[q |-> 1], [k |-> 1, t |-> "a"], [k |-> 5, t |-> 7]', '[k |-> 5, t |-> "b"]', '[q |-> 2]'],
    'key-of-another-kind': ['[t |-> "p", n |-> 1], [t |-> "q"], [t |-> "p", n |-> 3], [t |-> "p", n |-> 2]', '[t |-> "q"]', '[t |-> 1, n |-> 2]'],
    'key-of-another-kind-first': ['[t |-> "q"], [t |-> "p", n |-> 1], [t |-> "p", n |-> 3], [t |-> "p", n |-> 2]', '[t |-> 1, n |-> 2]', '[t |-> "q"]'],
    'typed-elements': ['[k |-> 1, m |-> a_1], [q |-> 1], [k |-> 2, m |-> b_1]', '[k |-> 1, m |-> b_1]', '[q |-> 2]'],
    'typed-elements-later': ['[q |-> 1], [k |-> 2, m |-> b_1], [k |-> 1, m |-> a_1]', '[k |-> 2, m |-> a_1]', '[q |-> 2]'],
    'typed-key': ['[t |-> "p", m |-> a_1], [t |-> "q"], [t |-> "r"], [t |-> "s", m |-> a]', '[t |-> "q"]', '[t |-> "p", m |-> b_1]'],
    'tuple-element': ['[t |-> "p", n |-> 1], [t |-> "q"], <<1, 2>>, [t |-> "p", n |-> 2]', '[t |-> "p", n |-> 2]', '[t |-> "q"]'],
    'number-element': ['[t |-> "p", n |-> 1], [t |-> "q"], 7, [t |-> "p", n |-> 2]', '[t |-> "p", n |-> 2]', '[t |-> "q"]'],
    'field-not-scalar': ['[t |-> "p", n |-> <<1>>], [t |-> "q"], [t |-> "p", n |-> <<2>>], [t |-> "p", n |-> 2]', '[t |-> "p", n |-> <<2>>]', '[t |-> "q"]'],
    'field-tuples': ['[t |-> "q"], [t |-> "p", n |-> <<1, 1>>], [t |-> "p", n |-> <<2, "a">>]', '[t |-> "p", n |-> <<1, "b">>]', '[t |-> "q"]'],
    'model-value-or-number': ['[t |-> "p", m |-> a], [t |-> "q"], [t |-> "p", m |-> 1], [t |-> "p", m |-> b]', '[t |-> "p", m |-> b]', '[t |-> "q"]'],
  }).map(([n, [vals, k1, k2]]) => ({ name: 'member-record-' + n, cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\nCONSTANTS a = a b = b a_1 = a_1 b_1 = b_1\n',
    tla: m('MemberRecord', 'Naturals, Sequences', `CONSTANTS a, b, a_1, b_1\nVARIABLES msgs, x, h\nVals == << ${vals} >>\nInit == msgs = {} /\\ x = 0 /\\ h = 0
Next == \\/ x < Len(Vals) /\\ x' = x + 1 /\\ msgs' = msgs \\cup {Vals[x + 1]} /\\ h' = h
        \\/ ${k1} \\in msgs /\\ h' = 1 /\\ UNCHANGED <<msgs, x>>\n        \\/ ${k2} \\in msgs /\\ h' = 2 /\\ UNCHANGED <<msgs, x>>`) })),
  // Temporal properties decided without the product of the graph and the tableau (`no_violation`):
  // properties that hold, with one branch and several, with the states kept (CONSTRAINT) or not; and
  // properties that are violated or whose predicates fail, which the product then decides
  ...Object.entries({
    holds: ['Fair', 'Holds', ''], 'holds-kept': ['Fair', 'Holds', 'CONSTRAINT Always\n'], 'branches-hold': ['Fair', 'Many2', ''],
    'branches-hold-kept': ['Fair', 'Many2', 'CONSTRAINT Always\n'], 'infinitely-often': ['Fair', 'Live', ''], violated: ['Weak', 'Holds', ''],
    'branch-violated': ['Fair', 'Many', ''], 'infinitely-often-violated': ['Weak', 'Live', ''], 'eventually-always': ['Fair', 'Stable', ''],
    error: ['Fair', 'Erring', ''], 'error-kept': ['Fair', 'Erring', 'CONSTRAINT Always\n'], 'error-leads-to': ['Weak', 'Erring2', ''],
  }).map(([n, [spec, prop, more]]) => ({ name: 'live-product-' + n, file: 'LiveProduct.tla', cfg: `SPECIFICATION ${spec}\nPROPERTY ${prop}\nCHECK_DEADLOCK FALSE\n${more}` })),
  // Values that come back after a level without them: the search on ids lets go of a value no state
  // left to expand is made of (`hashcons::sweep`) and an equal value takes its id again
  { name: 'values-let-go-come-back', cfg: INV, tla: m('ValuesBack', 'Naturals', `VARIABLES msgs, x, f
Recs == {[t |-> "p", n |-> i] : i \\in 0..3}
Init == msgs = {} /\\ x = 0 /\\ f = [i \\in 1..2 |-> {}]
Next == \\/ \\E r \\in Recs : r \\notin msgs /\\ msgs' = msgs \\cup {r} /\\ UNCHANGED <<x, f>>
        \\/ \\E r \\in msgs : msgs' = msgs \\ {r} /\\ x' = (x + 1) % 3 /\\ f' = [f EXCEPT ![1 + (x % 2)] = {r} \\cup @]
        \\/ [t |-> "p", n |-> x] \\in msgs /\\ x' = (x + 2) % 3 /\\ f' = [i \\in 1..2 |-> {}] /\\ UNCHANGED msgs
Inv == \\A i \\in 1..2 : f[i] \\subseteq Recs`) },
  // a record the step cache looks for in a set of records after the search let go of it (`in_regular`):
  // it is in none of the sets held
  { name: 'record-let-go-not-in-set', cfg: INV, tla: m('RecBack', 'Naturals', `VARIABLES msgs, x, y
Init == msgs = {} /\\ x = 0 /\\ y = 0
Next == \\/ x < 5 /\\ msgs' = msgs \\cup {[t |-> "p", n |-> x]} /\\ x' = x + 1 /\\ UNCHANGED y
        \\/ [t |-> "p", n |-> (x + 3) % 6] \\in msgs /\\ y < 4 /\\ y' = y + 1 /\\ UNCHANGED <<msgs, x>>
        \\/ [t |-> "q", n |-> x] \\in msgs /\\ y' = 9 /\\ UNCHANGED <<msgs, x>>
Inv == y < 9`) },
  // a set of records the step cache looks for in a set of records after the search let go of it
  // (`in_regular`): TLC refuses to compare the set with a record, whether its node is held or not
  { name: 'set-let-go-in-set-of-records', cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n', tla: m('SetBack', 'Naturals', `VARIABLES msgs, x, y
Init == msgs = {} /\\ x = 0 /\\ y = 0
Next == \\/ {[a |-> x]} \\in msgs /\\ y' = 1 /\\ UNCHANGED <<msgs, x>>
        \\/ x < 3 /\\ x' = x + 1 /\\ UNCHANGED <<msgs, y>>
        \\/ msgs = {} /\\ x = 3 /\\ msgs' = {[a |-> 7]} /\\ UNCHANGED <<x, y>>`) },
  // a predicate of a temporal property that cannot be evaluated where x = 2: TLC evaluates the predicates
  // as it searches and stops there, whether the check of the graph would ask for that value or not, and
  // before a violation or a deadlock it finds later
  ...[['not-asked', 'Loop', 'Cut', ''], ['before-violation', 'Spec', 'Never', 'CHECK_DEADLOCK FALSE\n'], ['before-deadlock', 'Spec', 'Holds', ''],
    ['before-safety-part', 'Spec', 'Early', 'CHECK_DEADLOCK FALSE\n']].map(([n, spec, prop, extra]) => ({
    name: 'temporal-error-' + n, cfg: `SPECIFICATION ${spec}\nPROPERTY ${prop}\n${extra}`, tla: m('LiveErr', 'Naturals', `VARIABLE x
Init == x = 0
Next == x < 3 /\\ x' = x + 1
Loop == Init /\\ [][Next \\/ (x = 3 /\\ x' = 0)]_x /\\ WF_x(Next \\/ (x = 3 /\\ x' = 0))
Spec == Init /\\ [][Next]_x
Bad(p) == IF x = 2 THEN 1 \\in "a" ELSE p
Holds == <>[](Bad(x = 3)) \\/ []<>(x = 0)
Cut == <>[](Bad(TRUE)) \\/ []<>(x = 2)
Never == <>(Bad(x = 5))
Early == [](x = 3 => [](x = 1)) /\\ (<>[](Bad(x = 3)) \\/ []<>(x # 9))`) })),
  // the same with a predicate that fails only in the initial state, which TLC evaluates when it has
  // expanded it (here the check had nothing to ask of it)
  { name: 'temporal-error-initial-state', cfg: 'SPECIFICATION Spec\nPROPERTY Prop0\nCHECK_DEADLOCK FALSE\n', tla: m('LiveErrInit', 'Naturals, TLC, FiniteSets', `VARIABLES vx, vy
vars == <<vx, vy>>
MkX(n) == [a |-> n, t |-> <<n, {n}>>, f |-> [i \\in 0..n |-> i]]
MkY(n) == {<<i, "k">> : i \\in 1..n}
x == vx.a
y == Cardinality(vy)
Init == vx \\in {MkX(v) : v \\in {0}} /\\ vy = MkY(0)
A0 == x < 1 /\\ vx' = MkX((x + y) % 2) /\\ vy' = MkY(y)
Next == A0
Bad(p) == IF x = 0 /\\ y = 0 THEN 1 \\in "a" ELSE p
Spec == Init /\\ [][Next]_vars
Prop0 == (<>[](Bad(y = 0)) \\/ []<>(y = 0)) /\\ (<>(x < 2))`) },
  // more than 65,536 actions (the existential split into one action per value, as TLC does): the units of
  // the step cache of the 65,537th action and of the first had the same number, so a state took the
  // successors cached for the other action
  { name: 'step-cache-many-actions', tla: m('Units', 'Naturals', `VARIABLE x
Init == x = 0
A(i) == (x = 0 /\\ i = 5 /\\ x' = 1) \\/ (x = 1 /\\ i = 6 /\\ x' = 2)
Next == \\E i \\in 1..33000 : A(i)`), cfg: 'INIT Init\nNEXT Next\n' },
  // a function that is not built belongs to the states it became a value in, on either side of a prime
  // (`Evaluator::tie`), as TLC's FcnLambdaValue does; issue 267
  ...Object.entries({
    'primed-violated': ["f == [i \\in Nat |-> x]", '0', "f'[0] = f[0]"],
    'primed-let': ["f == [i \\in Nat |-> x]", '0', "LET g == f' IN g[0] = f[0]"],
    'primed-record': ["f == [i \\in Nat |-> x]", '0', "[a |-> f]'.a[0] = f[0]"],
    'primed-except': ["f == [[i \\in Nat |-> x] EXCEPT ![1] = @ + 1]", '0', "f'[0] = x' /\\ f'[1] = x' + 1"],
    'primed-domain': ["f == [i \\in Nat \\ {x} |-> 0]", '0', "x' \\notin DOMAIN f'"],
    'primed-nested': ["f[n \\in Nat] == [i \\in 0..1 |-> IF n = 0 THEN x ELSE f[n - 1][i]]", '0', "f'[2][0] = x'"],
    'bound-name': ["f == [i \\in Nat |-> x + 3 * x']", '0', "\\A g \\in {f} : g[0]' = x + 3 * x'"],
    'bound-recursive': ["f[i \\in 1..2] == IF i = 1 THEN x ELSE f[i - 1]", "{g[2]' : g \\in {f}}", "y' = {x}"],
    'kept-in-record': ["Op(r) == r.f[0] = x /\\ r.f[0]' = x'", '0', 'Op([f |-> [i \\in Nat |-> x]])'],
    'enabled-in-body': ["f == [i \\in Nat |-> ENABLED (x = 1 /\\ x' = i)]", '0', "f'[0] = (x' = 1)"],
    'handed-down': ['RECURSIVE Run(_, _)\nRun(r, n) == IF n = 0 THEN r ELSE Run([r EXCEPT !.c = r.c + 1], n - 1)',
      "Run([f |-> [i \\in Nat |-> x'], c |-> 0], 40).f[0]", "y' = x'"],
    'outside-own-domain': ['f[i \\in 1..3] == f[i - 1]', 'f[2]', "y' = 0"],
  }).map(([n, [defs, y, step]]) => ({ name: 'lazy-function-' + n, cfg: 'INIT Init\nNEXT Next\nPROPERTY Prop\n',
    tla: m('LazyFunction', 'Naturals', `VARIABLES x, y\n${defs}\nInit == x = 0 /\\ y = 0\nNext == x' \\in 0..2 /\\ y' = ${y}\nProp == [][${step}]_x`) })),
  // (TLC does not take a list of one item apart, so the function is made in a state)
  { name: 'lazy-function-not-split', cfg: INV,
    tla: m('LazyFunction', 'Naturals', "VARIABLE x\nInit == x = 0\nNext == /\\ \\E g \\in {[i \\in Nat |-> x]} : x < 3 /\\ x' = g[0] + 1\nInv == TRUE") },
  // a function over Nat made in the current state and applied under a prime
  { name: 'lazy-function-bound-infinite', cfg: INV, tla: m('LazyFunction', 'Naturals', `VARIABLES x, y
f == [i \\in Nat |-> y]
Init == x = 0 /\\ y = 0
Next == y < 3 /\\ y' = y + 1 /\\ \\E g \\in {f} : x' = (g[0] + y)'
Inv == x = 2 * y`) },
  // the compiled code kept a recursive function lazy where the definition is named, so the tree-walker
  // found the violation and the default did not (the second module of issue 267)
  { name: 'lazy-function-recursive-named', cfg: INV, tla: m('LazyFunction', 'Naturals, FiniteSets', `VARIABLES x, y
Init == x = 0 /\\ y = 0
Ap(G(_), v) == G(v)
Id(v) == v
FB(v) == Ap(Id, v)
f[i \\in 1..2] == IF i = 1 THEN y ELSE f[i-1]
Op(r) == LET P(g) == (g[1] + y)' IN Cardinality(r) = 1 /\\ x' = FB(CHOOSE n \\in 0..9 : \\E g \\in r : n = P(g))
Next == y < 3 /\\ y' = y + 1 /\\ Op({f})
Inv == x = 2 * y`) },
  // model-checker-hardening 482, 488, 579 to 582, 656, 657: how TLC takes a property apart, simplifies it, and
  // where it evaluates its predicates. One module: x counts to 2.
  ...Object.entries({
    // a label or a bullet of a disjunction is not looked through
    'label-always-error-first': ['Prop == L :: [](x = 1)', "Next == x' = CASE x = 1 -> 1"],
    'always-error-second': ['Prop == [](x = 1)', "Next == x' = CASE x = 1 -> 1"],
    'bullet-always-error-first': ['Prop == \\/ [](x = 1)', "Next == x' = CASE x = 1 -> 1"],
    'label-false-part': ['Prop == [](x >= 0) /\\ lbl :: FALSE'],
    'label-on-parts': ['Prop == lbl :: ([](x >= 0) /\\ FALSE)'],
    'label-let-false': ['Prop == lbl :: (LET y == x IN FALSE)'],
    'label-ignored-argument': ['Never(v) == FALSE\nProp == lbl :: Never(x)'],
    'let-false': ['Prop == LET y == x IN FALSE'],
    'label-temporal-operator-of-let': ['Prop == LET F(a) == <>(x = a) IN L :: F(9)'],
    // constants stay under a temporal operator
    'leads-to-false': ['Prop == (x = 2) ~> FALSE'],
    'leads-to-false-nested': ['Prop == []((x = 2) => <>FALSE)'],
    'eventually-always-false-leads-to-error': ['Prop == <>[]FALSE ~> (<<1>>[x + 2] = 1)'],
    'always-false-leads-to-error': ['Prop == []FALSE ~> (<<1>>[x + 2] = 1)'],
    'always-true': ['Prop == []([]TRUE)'],
    'eventually-true': ['Prop == <>TRUE'],
    'eventually-true-fair': ['Prop == <>TRUE', undefined, " /\\ WF_x(x' = x + 1)"],
    'always-always-false-constant': ['C == Len(<<1, 2, 3>>) = 2\nProp == [][]C'],
    'if-error-in-guard': ['Prop == (IF 1 = x % x THEN <>FALSE ELSE FALSE) ~> FALSE'],
    'if-error-in-guard-negated': ['Prop == ~(IF 1 = x % x THEN []FALSE ELSE <>FALSE)'],
    'if-guard-true-in-no-state': ['Prop == IF TRUE \\/ x = 1 THEN <>(x = 2) ELSE [](x = 7)'],
    'if-false-branch': ['Prop == IF FALSE THEN <>FALSE ELSE FALSE'],
    'if-false-branch-error': ['Prop == IF FALSE THEN <>FALSE ELSE FALSE', "Next == x < 2 /\\ x' = <<1>>[x + 1]"],
    'if-false-branch-fair': ['Prop == IF FALSE THEN <>FALSE ELSE FALSE', undefined, " /\\ WF_x(x' = x + 1)"],
    'if-state-or-false': ['Prop == IF x = 1 THEN <>(x = 1) ELSE FALSE'],
    'label-always-always-false': ['Prop == L :: ([]([]FALSE))'],
    'label-always-and-state': ['Prop == L :: ([](x >= 0) /\\ x = 1)'],
    // a counterexample in one branch comes before an error in a later one, in the same state
    'branch-before-error': ['Prop == IF x = 1 THEN <>(x > 0 /\\ <<>>[x] = 1) ELSE FALSE'],
    // an operator argument that is not used has no level
    'ignored-operator': ["Op(P(_)) == FALSE\nL(p) == x\nProp == Op(L) ~> []<><<x' # x>>_x"],
    'ignored-lambda': ["Op(P(_)) == FALSE\nProp == Op(LAMBDA p : x) ~> WF_x(x' = x)"],
    'used-operator': ['Op(P(_)) == P(1)\nL(p) == x = 1\nProp == Op(L) ~> []<>(x = 2)'],
    // the conditions of fairness are evaluated on every state and step
    'fair-property-error': ["Prop == WF_x(<<1>>[x + 1] = 1 /\\ x' = x + 1)"],
    'strong-fair-property-error': ["Prop == SF_x(<<1>>[x + 1] = 1 /\\ x' = x + 1)"],
    'fair-spec-error': ['Prop == <>(x = 0)', undefined, " /\\ WF_x(<<1>>[2] = 1 /\\ x' = x + 1)"],
    'fair-part-of-next': ['Prop == <>(x = 2)', "Step(i) == x < 2 /\\ (x' = x + i \\/ x' = 0)\nNext == \\E i \\in {1, 1 + x * 0} : Step(i)", " /\\ WF_x(\\E i \\in {1, 1 + x * 0} : x < 2 /\\ x' = x + i)"],
    'fair-guard-left-out': ['Prop == <>(x = 0)', "Next == \\E i \\in {1, 1 + x * 0} : x < 2 /\\ x' = <<1, 2>>[x + i]", " /\\ WF_x(\\E i \\in {1, 1 + x * 0} : x' = <<1, 2>>[x + i])"],
    // predicates of a tableau in the initial states
    'init-error-in-both': ['Prop == <>(<<1>>[x + 2] = 1)', undefined, '', 'x \\in {0, 1}'],
    'init-error-in-one': ['Prop == <>(<<1>>[x + 1] = 1)', undefined, '', 'x \\in {0, 1}'],
    'init-error-in-last': ['Prop == <>(<<1, 1>>[x + 1] = 3)', undefined, '', 'x \\in {0, 1, 2}'],
    'init-error-then-init-error': ['Prop == <>(<<1>>[x + 2] = 1)', undefined, '', 'x \\in {0, 1} /\\ (x = 1 => <<>>[x] = 1)'],
    'init-error-then-violation': ['Prop == <>(<<1, 1>>[x + 2] = 3) /\\ (x < 1)', undefined, '', 'x \\in {0, 1}'],
    'init-violation-then-error': ['Prop == (x > 0) /\\ <>(<<1>>[x + 1] = 3)', undefined, '', 'x \\in {0, 1}'],
    'init-error-leads-to': ['Prop == (x = 0) ~> (<<1>>[x + 2] = 1)', undefined, '', 'x \\in {0, 1}'],
    'init-error-and-violation': ['Prop == <>(<<1>>[x + 2] = 1)\nInv == x > 0', undefined, '', 'x \\in {0, 1}', 'INVARIANT Inv\n'],
    'init-error-then-violation-of-invariant': ['Prop == <>(<<1, 1>>[x + 2] = 3)\nInv == x < 1', undefined, '', 'x \\in {1, 0}', 'INVARIANT Inv\n'],
    'init-error-then-violation-later': ['Prop == <>(IF x = 0 THEN <<1>>[x + 2] = 3 ELSE x = 5)\nInv == x < 1', undefined, '', 'x \\in {0, 1}', 'INVARIANT Inv\n'],
    'init-error-then-violation-outside-constraint': ['Prop == <>(IF x = 0 THEN <<1>>[x + 2] = 3 ELSE x = 5)\nInv == x < 1\nC == x < 1', undefined, '', 'x \\in {0, 1}', 'INVARIANT Inv\nCONSTRAINT C\n'],
  }).map(([n, [prop, next = "Next == x < 2 /\\ x' = x + 1", fair = '', init = 'x = 0', cfg = '']]) => ({
    name: 'property-' + n, cfg: 'SPECIFICATION Spec\nPROPERTY Prop\nCHECK_DEADLOCK FALSE\n' + cfg,
    tla: m('Property', 'Integers, Sequences', `VARIABLE x\nInit == ${init}\n${next}\nSpec == Init /\\ [][Next]_x${fair}\n${prop}`),
  })),
  // model-checker-hardening 487, 537, 638: when TLC builds a function constructor or a UNION, and how it finds
  // an argument in a domain. E is an error where it is evaluated.
  ...Object.entries({
    // a function is built for its DOMAIN ...
    'domain': 'DOMAIN [i \\in {1} |-> E] = {1}',
    'domain-of-let': 'LET g == [i \\in {1} |-> E] IN DOMAIN g = {1}',
    'domain-of-definition': ['DOMAIN G = {1}', 'G == [i \\in {1} |-> E]'],
    'domain-of-argument': 'Tag(Var("T", E)) = "T"',
    'domain-of-if': 'DOMAIN (IF x = 0 THEN [i \\in {1} |-> E] ELSE <<>>) = {1}',
    'domain-in-quantifier': '\\E i \\in DOMAIN [i \\in {1} |-> E] : i = 1',
    'domain-of-part': 'DOMAIN [i \\in {1, 2} |-> <<5>>[i]] = {1, 2}',
    // ... unless it has been applied before
    'domain-after-application': 'LET g == [i \\in {1, 2} |-> <<5>>[i]] IN g[1] = 5 /\\ DOMAIN g = {1, 2}',
    'application-after-domain': 'LET g == [i \\in {1, 2} |-> <<5>>[i]] IN DOMAIN g = {1, 2} /\\ g[1] = 5',
    'domain-after-application-of-argument': ['Both([i \\in {1, 2} |-> <<5>>[i]])', 'Both(g) == g[1] = 5 /\\ DOMAIN g = {1, 2}'],
    'domain-after-application-of-definition': ['G[1] = 5 /\\ DOMAIN G = {1, 2}', 'G == [i \\in {1, 2} |-> <<5>>[i + x]]'],
    'domain-of-recursive': 'LET g[i \\in 0..2] == IF i = 0 THEN 0 ELSE IF i = 2 THEN E ELSE g[i - 1] IN DOMAIN g = 0..2',
    // the function of an application is evaluated without building those in it
    'element-of-tuple': '<<1, [i \\in {1} |-> E]>>[1] = 1',
    'element-of-record': '[a |-> 1, b |-> [i \\in {1} |-> E]]["a"] = 1',
    'field-of-record': '[a |-> 1, b |-> [i \\in {1} |-> E]].a = 1',
    'domain-of-element': 'DOMAIN (<<[i \\in {1} |-> E]>>[1]) = {1}',
    'domain-of-element-of-let': 'LET t == <<[i \\in {1} |-> E]>> IN DOMAIN t[1] = {1}',
    'argument-of-element': 'Tag(<<Var("T", E), "">>[1]) = "T"',
    'element-compared': '<<[i \\in {1} |-> E]>>[1] # <<>>',
    'element-of-element': '<<<<[i \\in {1} |-> E], 3>>>>[1][2] = 3',
    'element-applied': '<<[i \\in {1, 2} |-> <<5>>[i]]>>[1][1] = 5',
    'element-applied-to-error': '<<[i \\in {1, 2} |-> <<5>>[i]]>>[1][2] = 5',
    'element-in-let': 'LET t == <<1, [i \\in {1} |-> E]>> IN t[1] = 1',
    'element-in-let-measured': 'LET t == <<1, [i \\in {1} |-> E]>> IN t[1] = 1 /\\ Len(t) = 2',
    'measured-in-let': 'LET t == <<1, [i \\in {1} |-> E]>> IN Len(t) = 2 /\\ t[1] = 1',
    'domain-in-tuple': '<<DOMAIN [i \\in {1} |-> E]>>[1] = {1}',
    'domain-in-domain-of-function': '[t \\in {DOMAIN [i \\in {1} |-> E]} |-> 2][{1}] = 2',
    'set-in-tuple': '<<1, {[i \\in {1} |-> E]}>>[1] = 1',
    'cardinality-of-set': 'Cardinality({[i \\in {1} |-> E]}) = 1',
    'error-in-tuple': '<<1, E>>[1] = 1',
    'removed-from-set': 'Fold(<<1>>, {[i \\in {1} |-> E]})[1] = 1',
    'removed-from-set-in-set': 'Fold(<<1>>, {{<<[i \\in {1} |-> E]>>}})[1] = 1',
    'removed-definition-from-set': ['Fold(<<1>>, {{G}})[1] = 1', 'G == [i \\in {1} |-> E]'],
    'equal-to-itself': 'LET s == {[i \\in {1} |-> E]} IN <<1, s = s>>[1] = 1',
    'equal-element': 'LET s == {[i \\in {1} |-> E]} IN <<1, s = {1, 2}>>[1] = 1',
    'united-with-itself': 'LET s == {[i \\in {1} |-> E]} IN <<1, s \\cup s>>[1] = 1',
    'member-of-its-set': 'LET g == [i \\in {1} |-> E] IN <<1, g \\in {g}>>[1] = 1',
    'primed-under-enabled': "ENABLED ([a |-> [t \\in {1} |-> x], b |-> 1]'[\"b\"] = 1)",
    'primed-error-under-enabled': "ENABLED (x' = <<1, [t \\in {1} |-> E]>>[1])",
    'function-without-its-error': '[i \\in {1} |-> E] # <<>>',
    // UNION: made at once from enumerations only
    'union-infinite-in-tuple': '<<1, UNION {Int, {1}}>>[1] = 1',
    'union-infinite-last-in-tuple': '<<1, UNION {{1}, Nat}>>[1] = 1',
    'union-infinite-compared-in-tuple': '<<UNION {Int, {1}}>> # <<>>',
    'union-of-incomparable-in-tuple': '<<1, UNION {{Int, {1}}}>>[1] = 1',
    'union-of-incomparable-in-record': '[a |-> 1, b |-> UNION {{Int, {1}}}].a = 1',
    'union-of-incomparable-sets': '<<1, UNION {{Int}, {{1}}}>>[1] = 1',
    'union-infinite-compared': 'UNION {Int, {1}} # {}',
    'union-infinite-member': '1 \\in UNION {Int, {1}}',
    'union-infinite-member-itself': 'Int \\in UNION {Int, {1}}',
    'union-infinite-sets': '<<1, UNION {Int, Nat}>>[1] = 1 /\\ 1 \\in UNION {Int, Nat}',
    'union-in-let': 'LET U == UNION {Int, {1}} IN TRUE',
    'union-of-mixed': '1 \\in UNION {{1}, {"a"}}',
    'union-of-mixed-in-tuple': '<<1, UNION {{1}, {"a"}}>>[1] = 1',
    'union-of-mixed-with-interval': '<<1, UNION {1..2, {"a"}}>>[1] = 1',
    'union-of-mixed-with-interval-member': '1 \\in UNION {1..2, {"a"}}',
    'union-with-non-set': '<<1, UNION {{1}, 2}>>[1] = 1',
    'union-finite': 'UNION {{3, 1}, {2, 1}, 1..2} = 1..3 /\\ UNION {{3, 1}, {2}} = 1..3',
    // an argument is looked for by equality
    'argument-subset-int': '[e \\in {SUBSET Int} |-> TRUE][SUBSET Int]',
    'argument-subset-nat': '[e \\in {SUBSET Nat} |-> TRUE][SUBSET Nat]',
    'argument-subset-of-two': '[e \\in {SUBSET Int, SUBSET Nat} |-> e = SUBSET Nat][SUBSET Nat]',
    'argument-subset-in-let': 'LET f == [e \\in {SUBSET Int} |-> TRUE] IN DOMAIN f # {} /\\ f[SUBSET Int]',
    'argument-subset-other': '[e \\in {SUBSET Int} |-> TRUE][SUBSET Nat]',
    'argument-int': '[e \\in {Int} |-> TRUE][Int]',
    'member-subset-int': 'SUBSET Int \\in {SUBSET Int}',
    'member-subset-int-of-let': 'LET S == {SUBSET Int} IN SUBSET Int \\in S',
    'member-other-kind': '{1} \\in {1}',
    'member-other-kind-of-let': 'LET S == {1} IN "a" \\in S',
  }).map(([n, inv]) => ({ name: 'unbuilt-' + n, cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n',
    tla: m('Unbuilt', 'Integers, Sequences, FiniteSets', `VARIABLE x\nInit == x = 0\nNext == x < 2 /\\ x' = x + 1\nE == <<1>>[x + 2]\nRECURSIVE Fold(_, _)\nFold(v, S) == IF S = {} THEN v ELSE Fold(v, S \\ {CHOOSE y \\in S : TRUE})\nVar(t, v) == [s \\in {t} |-> v]\nTag(v) == CHOOSE t \\in DOMAIN v : TRUE\n${[inv].flat()[1] ?? ''}\nInv == ${[inv].flat()[0]}`) })),
  // ... and in an action, where the successors are counted
  ...Object.entries({
    'step-element': "x' = <<x + 1, [i \\in {1} |-> E]>>[1]",
    'step-domain': "x' = x + 1 /\\ DOMAIN [i \\in {1} |-> E] = {1}",
    'step-function': "x' = <<[i \\in {1} |-> E]>>[1]",
    'step-element-of-element': "x' = <<<<x + 1, [i \\in {1} |-> E]>>>>[1]",
    'step-quantifier': "\\E y \\in <<{x + 1}, [i \\in {1} |-> E]>>[1] : x' = y",
    'step-guard': "<<x, [i \\in {1} |-> E]>>[1] = x /\\ x' = x + 1",
    'step-union': "x' = <<x + 1, UNION {Int, {1}}>>[1]",
    'step-domain-of-element': "x' = x + 1 /\\ DOMAIN <<1, [i \\in {1} |-> E]>>[2] = {1}",
  }).map(([n, next]) => ({ name: 'unbuilt-' + n, cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n',
    tla: m('Unbuilt', 'Integers, Sequences, FiniteSets', `VARIABLE x\nInit == x = 0\nE == <<1>>[x + 2]\nNext == x \\in 0..1 /\\ ${next}`) })),
  // what the compiler takes over from the tree-walker with instances, replaced constants and what is
  // substituted written in (src/special.rs), as the next-state relation, an invariant or a property
  ...Object.entries({
    'step-of-instance': ['I!Next /\\ UNCHANGED b'],
    'step-of-instance-and-own': ["I!Up /\\ b' = Cardinality(s')"],
    'refines': ["I!Next /\\ UNCHANGED b", 'PROPERTY Refines'],
    'refines-by-expression': ["Own", 'PROPERTY RefinesE'],
    'refines-not': ["Own \\/ (a = 2 /\\ a' = 0 /\\ UNCHANGED <<b, s>>)", 'PROPERTY Refines'],
    'refines-not-by-expression': ["Own \\/ (a = 2 /\\ a' = 0 /\\ s' = {1} /\\ UNCHANGED b)", 'PROPERTY RefinesE'],
    'invariant-of-instance': ['Own', 'INVARIANT InvI'],
    'invariant-of-instance-fails': ["Own \\/ (s' = {} /\\ a' = 3 /\\ b' = 2)", 'INVARIANT InvI'],
    // (once every variable has a value, what follows is a condition on the two states)
    'condition-after-steps': ["\\E x \\in 0..3, y \\in 0..1 : a' = x /\\ b' = y /\\ s' = s \\cup {x} /\\ (a' > b' \\/ a' = 0) /\\ s' # {b} /\\ \\E z \\in s' : z >= a"],
    'unchanged-after-steps': ["\\E x \\in 0..3 : a' = x /\\ UNCHANGED <<b, s>> /\\ (a = x \\/ b = 0) /\\ UNCHANGED b", 'INVARIANT InvI'],
    // (`UNCHANGED a` reads a, which nothing else here does)
    'unchanged-read-by-the-step-cache': ["(s' = s \\cup {0} /\\ b' = b /\\ a' = b /\\ UNCHANGED a) \\/ (a < 3 /\\ a' = a + 1 /\\ UNCHANGED <<b, s>>)"],
    'next-value-of-unchanged': ["(UNCHANGED a /\\ s' = s /\\ b' = a' % 2) \\/ (a < 3 /\\ a' = a + 1 /\\ UNCHANGED <<b, s>>)"],
    'implication-in-step': ["\\E x \\in 0..3 : (x > a => x = a + 1) /\\ a' = x /\\ (b = 1 => s = {}) /\\ (a = 0 => s' = {x}) /\\ (a # 0 => s' = s) /\\ b' = 0"],
    'function-applied-to-next-value': ["\\E x \\in 0..3 : a' = x /\\ s' = {x} /\\ b' = <<1, 0, 1, 0>>[a' + 1] /\\ Head(<<s', s>>) # s"],
    'subset-and-union': ["\\E x \\in SUBSET (0..2) : s \\subseteq x /\\ s' = UNION {x, s, {b}} /\\ a' = Cardinality(s') /\\ UNCHANGED b", 'INVARIANT InvS'],
    'fold-in-step': ["\\E x \\in 0..2 : s' = s \\cup {x} /\\ a' = FoldSet(LAMBDA p, q : p + q, 0, s') /\\ UNCHANGED b"],
    'union-of-non-set': ["a < 2 /\\ a' = a + 1 /\\ s' = UNION {s, IF a = 1 THEN 7 ELSE {}} /\\ UNCHANGED b"],
    'subset-of-non-set': ["a < 2 /\\ a' = a + 1 /\\ UNCHANGED b /\\ s' = {a} /\\ s' \\subseteq (IF a = 1 THEN 7 ELSE 0..2)"],
    'assert-in-step': ["a < 3 /\\ Assert(a < 2, \"a\") /\\ a' = a + 1 /\\ UNCHANGED <<b, s>>"],
  }).map(([n, [next, check = '']]) => ({ name: 'written-in-' + n, also: ['WrittenInner.tla'],
    cfg: `INIT Init\nNEXT Next\nCONSTANT N <- Three\nCHECK_DEADLOCK FALSE\n${check}\n`,
    tla: m('W', 'Naturals, FiniteSets, Sequences, TLC, FiniteSetsExt', `CONSTANT N
VARIABLES a, b, s
Three == 1 + 2
I == INSTANCE WrittenInner WITH K <- N, v <- a, w <- s
E == INSTANCE WrittenInner WITH K <- N, v <- Cardinality(s), w <- {x \\in 0..N : x \\in s}
Init == a = 0 /\\ b \\in 0..1 /\\ s = {}
Own == a < N /\\ a' = a + 1 /\\ s' = s \\cup {a} /\\ b' = b
Refines == [][I!Next]_(I!T)
RefinesE == [][E!Up]_(E!T)
InvI == I!Small /\\ b < 2
InvS == s \\subseteq 0..N /\\ a <= Cardinality(UNION {s, {b}})
Next == ${next}`) })),
  // An assumption is of constant level (SANY's check), whatever it comes to; an argument that an operator
  // does not use has no level
  ...Object.entries({
    'or-after': 'TRUE \\/ x = 0',
    'or-before': 'x = 0 \\/ TRUE',
    'variable': 'x = 0',
    'primed': "x' = x' \\/ TRUE",
    'temporal': '[]TRUE',
    'operator': 'TRUE \\/ Q',
    'quantifier': '\\A q \\in {} : x = q',
    'used-argument': 'Same(x)',
    'used-operator': 'Apply(L)',
    'recursive-argument': 'Down(2, x)',
    'let-used': 'LET y == x IN y = y',
    'unused-argument': 'Drop(x)',
    'unused-argument-twice': 'Drop2(x)',
    'unused-operator': 'DropOp(L)',
    'let-unused': 'LET y == x IN TRUE',
    'constant': 'Same(1) /\\ Apply(K) /\\ Down(2, 1)',
  }).map(([n, a]) => ({ name: 'assume-level-' + n, cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n',
    tla: m('AssumeLevel', 'Integers', `VARIABLE x\nDrop(v) == TRUE\nDrop2(v) == Drop(v)\nSame(v) == v = v\nDropOp(P(_)) == TRUE\nApply(P(_)) == P(1)\nL(p) == x = p\nK(p) == p = p\nQ == x >= 0\nRECURSIVE Down(_, _)\nDown(n, v) == IF n = 0 THEN TRUE ELSE Down(n - 1, v)\nASSUME ${a}\nInit == x = 0\nNext == x < 2 /\\ x' = x + 1`) })),
  // DOMAIN of a function that cannot be built, reached through names: asked for twice, it is an error twice
  ...Object.entries({
    'parameter': 'F(Var(1))',
    'parameter-rec': 'LET f(v) == LET r[t \\in {1}] == Tag(v) IN r[1] IN f(Var(1)) = 1',
    'let': 'LET v == Var(1) IN [t \\in {1} |-> Tag(v)][1] = 1',
    'constant': 'Tag(G) = 1',
    'constant-domain': 'DOMAIN G = {1}',
    'constant-in-let': 'LET v == G IN [t \\in {1} |-> Tag(v)][1] = 1',
    'constant-applied-before': 'H[1] = 1 /\\ DOMAIN H = {1, 2}',
    'let-applied-before': 'LET v == H IN v[1] = 1 /\\ H[1] = 1 /\\ DOMAIN v = {1, 2}',
    'let-applied-after': 'LET v == H IN [t \\in {1} |-> DOMAIN v = {1, 2} /\\ v[1] = 1][1]',
  }).map(([n, inv]) => ({ name: 'unbuilt-domain-' + n, cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n',
    tla: m('UnbuiltDomain', 'Integers, Sequences', `VARIABLE x\nInit == x = 0\nNext == x < 2 /\\ x' = x + 1\nVar(a) == [t \\in {a} |-> <<1>>[2]]\nTag(v) == CHOOSE t \\in DOMAIN v : TRUE\nF(v) == [t \\in {1} |-> Tag(v)][1] = 1\nG == [t \\in {1} |-> <<1>>[2]]\nH == [t \\in {1, 2} |-> IF t = 2 THEN <<1>>[2] ELSE 1]\nInv == ${inv}`) })),
  // Temporal properties are translated through operators, quantifiers and connectives whatever their level
  ...Object.entries({
    'exists-empty': '(\\E q \\in {} : x = q) ~> Err',
    'exists-empty-implies': '(\\E q \\in {} : x = q) => <>Err',
    'exists-empty-named-set': '(\\E q \\in None : x = q) ~> Err',
    'exists-empty-in-let': '(LET y == x IN \\E q \\in {} : y = q) ~> Err',
    'exists-empty-operator': 'Empty ~> Err',
    'exists-empty-in-or': '((\\E q \\in {} : x = q) \\/ 1 = 2) ~> Err',
    'exists-state-set': '(\\E q \\in {x} : q = 5) ~> Err',
    'forall-empty': '(\\A q \\in {} : x = q) ~> (x = 2)',
    'if-chosen': '(IF 1 = 2 THEN x = 1 ELSE FALSE) ~> Err',
    'constant-error-in-and': '(x = 5 /\\ Bad) ~> (x = 1)',
    'constant-error-in-if': '(IF x = 5 THEN Bad ELSE TRUE) ~> (x = 2)',
    'constant-error-in-exists': '(\\E q \\in {1} : x = 5 /\\ Bad) ~> (x = 2)',
    'ignored-variable': 'DropV(x) ~> Err',
    'ignored-action': "DropV(x') ~> Err",
    'ignored-temporal': 'DropV(<>(x = 1)) ~> Err',
    'temporal-argument': 'Id(<>(x = 1))',
    'state-argument': 'Id(x = 1) ~> Id(x = 2)',
    'recursive': 'Down(2) ~> (x = 2)',
    'ignored-operator': "Drop2(L) ~> []<><<x' # x>>_x",
    'ignored-operator-lambda': "DropL(L) ~> WF_x(x' = x)",
    'ignored-operator-let': "DropLet(L) ~> []<><<x' # x>>_x",
    'ignored-operator-let-chain': 'Id(DropLet2(L)) => <>(x = 1)',
  }).map(([n, p]) => ({ name: 'translate-' + n, cfg: 'SPECIFICATION Spec\nPROPERTY Prop\nCHECK_DEADLOCK FALSE\n',
    tla: m('Translate', 'Integers, Sequences', `VARIABLE x\nNone == {}\nErr == Head(<<>>) = x\nBad == Head(<<>>) = 1\nEmpty == \\E q \\in {} : x = q\nId(p) == p\nDropV(v) == FALSE\nL(p) == x\nDrop(P(_)) == FALSE\nDrop2(P(_)) == Drop(P)\nDropL(P(_)) == Drop(LAMBDA p : P(p))\nDropLet(P(_)) == LET Q(z) == P(z) IN FALSE\nDropLet2(P(_)) == LET Q == P(1)  R == Q IN FALSE\nRECURSIVE Down(_)\nDown(n) == IF n = 0 THEN x = 1 ELSE Down(n - 1)\nInit == x = 0\nNext == x < 2 /\\ x' = x + 1\nSpec == Init /\\ [][Next]_x /\\ WF_x(Next)\nProp == ${p}`) })),
  // What the compiler took over after 0.4.14: each as an invariant, and most also as a condition of the action
  ...Object.entries({
    'enabled': 'ENABLED (a < 2 /\\ Up)',
    'enabled-angle': 'ENABLED <<a\' \\in {a, 2} /\\ UNCHANGED <<s, f>>>>_a',
    // (Small holds in every state, and not in every next state the ENABLED tries)
    'enabled-of-invariant': '~ENABLED (a\' \\in {a, 7} /\\ UNCHANGED <<s, f>> /\\ ~Small\')',
    'enabled-in-filter': '{i \\in 0..3 : ENABLED (a\' = i /\\ a\' > a /\\ UNCHANGED <<s, f>>)} # {3}',
    'enabled-bound': '\\A i \\in 0..2 : ENABLED (a = i /\\ Up) => i < 2',
    'fold-lambda': 'FoldSet(LAMBDA x, y : x + y + a, 0, s) < 6',
    'fold-operator': 'FoldFunction(+, 0, f) + FoldFunctionOnSet(Mix, a, f, s \\cap {0, 1}) < 9',
    'fold-seq': 'FoldLeft(LAMBDA x, y : x * 2 + y, a, <<f[0], a, 1>>) < 21',
    'select-seq': 'LET Over(x) == x > a IN Len(SelectSeq(<<f[0], f[1], 2, 3>>, Over)) > 1',
    'operator-argument': 'Twice(AddA, 1) + Twice(LAMBDA x : x + f[1], a) < 9',
    'operator-of-operator': 'LET G(x) == x + a  H(x) == Twice(G, x) IN Twice(H, 0) < 8',
    'filter-subset': '\\A t \\in {t \\in SUBSET (0..3) : Cardinality(t) = 2 /\\ a \\in t} : t # {a, a + 1} \\/ a < 2',
    'filter-subset-choose': '(CHOOSE t \\in {t \\in SUBSET (0..3) : a \\in t /\\ Cardinality(t) > 1} : TRUE) # {2, 0}',
    'filter-functions': '\\E g \\in {g \\in [0..1 -> 0..2] : g[0] + g[1] = a + 2} : g[0] > a',
    'filter-tuple-pattern': 'Cardinality({<<x, y>> \\in (0..2) \\X (0..2) : x + y = a + 1}) # 2 \\/ a = 0',
    'filter-error': '\\A t \\in {t \\in SUBSET (0..2) : IF t = {2} /\\ a = 2 THEN Head(<<>>) ELSE a \\in t} : t # {}',
    'record-set': 'Cardinality([y : s, x : 0..a, w : {a}]) < 9',
    'record-set-member': '[x |-> a, y |-> f[a % 2]] \\in [y : 0..3, x : 0..1]',
    'function-of-two': '[x, y \\in 0..2 |-> x * y + a][a, 2] < 6',
    'function-of-two-except': '[[x \\in 0..1, y \\in 0..2 |-> x + y] EXCEPT ![1, a] = @ + 2][1, a] < 5',
    'function-of-tuple': '[<<x, y>> \\in {<<0, 1>>, <<1, a>>} |-> x + y][1, a] < 3',
    'function-operand': 'Apply(Shift(a), 1) + Apply(f, a % 2) < 6',
    'replaced-constant': 'K + Apply(KF, a) + KOp(a) < 9',
    'constant-definition': 'Table[a] < 4',
    'constant-definition-error': 'a < 2 \\/ Broken[1] = 1',
  }).flatMap(([n, e]) => [
    ['', `/\\ a < 2 /\\ Up`, e],
    ['-action', `/\\ a < 2 /\\ Up /\\ (${e})`, 'TRUE'],
    ['-primed', `/\\ a < 2 /\\ Up /\\ (Cond)'`, 'Small'],
  ].filter(([k]) => !(k === '-primed' && e.includes('ENABLED'))).map(([k, next, inv]) => ({
    name: 'compiled-' + n + k, cfg: INV + 'INVARIANT Small\nCONSTANTS\n  K <- KDef\n  KF <- KFDef\n  KOp <- KOpDef\n',
    tla: m('Compiled', 'Integers, Sequences, FiniteSets, FiniteSetsExt, SequencesExt, Functions', `CONSTANTS K, KF, KOp(_)
VARIABLES a, s, f
KDef == 1 + 1
KFDef == [i \\in 0..2 |-> i + 1]
KOpDef(x) == x + 1
Table == [i \\in 0..2 |-> Cardinality({t \\in SUBSET (0..2) : i \\in t /\\ Cardinality(t) > i})]
Broken == [i \\in 1..2 |-> Head(<<>>)]
Mix(x, y) == x + 2 * y
AddA(x) == x + a
Twice(Op(_), x) == Op(Op(x))
Shift(k) == [i \\in 0..2 |-> f[i % 2] + k]
Apply(g, x) == g[x]
Small == a <= 2
Up == a' = a + 1 /\\ s' = s \\cup {a} /\\ f' = [f EXCEPT ![a % 2] = a + 1]
Init == a = 0 /\\ s \\in {{0}, {1, 2}} /\\ f = [i \\in 0..1 |-> i]
Cond == ${e}
Next == ${next}
Inv == ${inv}`) }))),
  // A variable given a value twice, and initial states from filters, record sets and functions of several names
  ...Object.entries({
    'assigned-twice': ['x = 0 /\\ y = 0', "x' \\in 0..2 /\\ x' \\in {x + 1, 5} /\\ y' = x' /\\ y' = (IF x > 0 THEN 2 ELSE 1)"],
    'assigned-twice-in-or': ['x = 0 /\\ y = 0', "x' = (x + 1) % 3 /\\ (y' = 0 \\/ y' = 1) /\\ (x' = 1 \\/ y' = 1)"],
    'initial-filter': ['x \\in {t \\in SUBSET (0..3) : Cardinality(t) = 2} /\\ y = Cardinality(x)', 'y > 0 /\\ y\' = y - 1 /\\ x\' = x'],
    'initial-filter-depends': ['y \\in 0..2 /\\ x \\in {t \\in SUBSET (0..2) : y \\in t}', 'y > 0 /\\ y\' = y - 1 /\\ x\' = x'],
    'initial-records': ['x \\in [n : 0..1, m : {2, 3}] /\\ y = x.n', 'x\' = [x EXCEPT !.n = 1 - @] /\\ y\' = x\'.n'],
    'initial-functions': ['x = [i \\in 0..1, j \\in 0..1 |-> i + j] /\\ y \\in {x[1, 1], x[0, 1]}', 'x\' = [x EXCEPT ![0, 0] = 1] /\\ y\' = x\'[0, 0]'],
    'initial-twice': ['x \\in 0..3 /\\ y = x + 1 /\\ x \\in {1, 2, 7} /\\ y = 3', 'UNCHANGED <<x, y>>'],
    'initial-error': ['x \\in 0..1 /\\ y = (IF x = 1 THEN Head(<<>>) ELSE 0)', 'UNCHANGED <<x, y>>'],
  }).map(([n, [init, next]]) => ({ name: 'compiled-' + n, cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n',
    tla: m('CompiledInit', 'Integers, Sequences, FiniteSets', `VARIABLES x, y\nInit == ${init}\nNext == ${next}`) })),
  // Fairness and temporal formulas: the conditions are compiled once they have been asked for a few times
  ...Object.entries({
    'weak': ['WF_vars(Up)', '<>(a = 4)'],
    'weak-fails': ['WF_vars(a < 3 /\\ Up)', '<>(a = 4)'],
    'strong': ['WF_vars(Flip) /\\ SF_vars(b = 1 /\\ Up)', '<>(a = 4)'],
    'strong-needed': ['WF_vars(Flip) /\\ WF_vars(b = 1 /\\ Up)', '<>(a = 4)'],
    'angle': ['WF_vars(Next)', '[]<><<Next>>_vars'],
    'enabled': ['WF_vars(Up) /\\ WF_vars(Flip)', '[](ENABLED Up => <>~ENABLED (a < 3 /\\ Up))'],
    'leads-to': ['WF_vars(Flip) /\\ WF_vars(Up)', '\\A i \\in 0..3 : (a = i /\\ Cardinality({t \\in SUBSET (0..2) : i \\in t}) > 0) ~> a > i'],
  }).map(([n, [fair, prop]]) => ({ name: 'compiled-fairness-' + n, cfg: 'SPECIFICATION Spec\nPROPERTY Prop\nCHECK_DEADLOCK FALSE\n',
    tla: m('CompiledLive', 'Integers, FiniteSets', `VARIABLES a, b, c\nvars == <<a, b, c>>\nUp == a < 4 /\\ a' = a + 1 /\\ UNCHANGED <<b, c>>\nFlip == b' = 1 - b /\\ UNCHANGED <<a, c>>\nTick == c' = (c + 1) % 4 /\\ UNCHANGED <<a, b>>\nNext == Up \\/ Flip \\/ Tick\nInit == a = 0 /\\ b = 0 /\\ c = 0\nSpec == Init /\\ [][Next]_vars /\\ ${fair}\nProp == ${prop}`) })),
  // A constraint that is constant: TRUE is dropped, FALSE is refused as an invariant's is
  ...Object.entries({
    'false': ['CONSTRAINT', 'FALSE'], 'false-computed': ['CONSTRAINT', '1 = 2'], 'true': ['CONSTRAINT', '1 = 1'], 'number': ['CONSTRAINT', '7'],
    'state': ['CONSTRAINT', 'x < 1'], 'action-false': ['ACTION_CONSTRAINT', '5 = 6'], 'action-true': ['ACTION_CONSTRAINT', 'TRUE'],
    'action-state': ['ACTION_CONSTRAINT', "x' < 2"],
  }).map(([n, [kind, con]]) => ({ name: 'refused-constraint-' + n, cfg: `INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n${kind} Con\n`,
    tla: m('RefusedConstraint', 'Integers', `VARIABLE x\nInit == x = 0\nNext == x < 3 /\\ x' = x + 1\nCon == ${con}`) })),
  // TLC asks a set operator's second set only about elements of the first, so an empty one takes any value
  ...Object.entries({
    'subseteq': '{} \\subseteq 7', 'subseteq-interval': '(1..x - 9) \\subseteq x', 'subseteq-nonempty': '{1} \\subseteq 7',
    'subseteq-left': '7 \\subseteq {}', 'cup': '({} \\cup 7) = 7 /\\ (x \\cup {}) = x', 'cap': '({} \\cap 7) = {} /\\ (7 \\cap {}) = {}',
    'diff': '({} \\ 7) = {}', 'diff-left': '(7 \\ {}) = 7', 'cap-nonempty': '({x} \\cap 7) = {}', 'cup-nonempty': '({x} \\cup 7) = {}',
  }).map(([n, inv]) => ({ name: 'empty-side-' + n, cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nCHECK_DEADLOCK FALSE\n',
    tla: m('EmptySide', 'Integers', `VARIABLE x\nInit == x = 0\nNext == x < 3 /\\ x' = x + 1\nInv == ${inv}`) })),
  // A function applied as a formula: an action enters the body of one that a LET operator gives, and an
  // initial state has to build it, unless it is recursive or its domain is no enumeration
  ...Object.entries({
    'let-operator': ['x = 0 /\\ y = 0', "x < 2 /\\ y' = y /\\ LET K(p) == [i \\in {0} |-> p] IN K(x' = x + 1)[0]"],
    'let-operator-branches': ['x = 0 /\\ y = 0', "x < 2 /\\ LET K(p) == [i \\in {0, 1} |-> p /\\ y' = i] IN \\E j \\in {0, 1} : K(x' = x + 1)[j]"],
    'let-operator-nested': ['x = 0 /\\ y = 0', "x < 2 /\\ y' = y /\\ LET K(p) == [i \\in {0} |-> p]  M(p) == K(p) IN M(x' = x + 1)[0]"],
    'let-operator-recursive': ['x = 0 /\\ y = 0', "x < 2 /\\ y' = y /\\ LET RECURSIVE K(_)  K(n) == IF n = 0 THEN [i \\in {0} |-> x' = x + 1] ELSE K(n - 1) IN K(2)[0]"],
    'let-operator-operator': ['x = 0 /\\ y = 0', "x < 2 /\\ y' = y /\\ LET K(P(_)) == [i \\in {0, 1} |-> P(i)] IN \\E j \\in {0, 1} : K(LAMBDA z : x' = x + z + 1)[j]"],
    'let-operator-out-of-domain': ['x = 0 /\\ y = 0', "x < 2 /\\ y' = y /\\ LET K(p) == [i \\in {0} |-> p] IN K(x' = x + 1)[1]"],
    'initial': ['x \\in {1, 2} /\\ [i \\in {0} |-> y = i][0]', 'UNCHANGED <<x, y>>'],
    'initial-assigned': ['x \\in {1, 2} /\\ y = 1 /\\ [i \\in {0, 1} |-> x = i][1]', 'UNCHANGED <<x, y>>'],
    'initial-other-element-fails': ['x = 0 /\\ y = 0 /\\ [i \\in {0, 1} |-> IF i = 0 THEN TRUE ELSE 1 = "a"][0]', 'UNCHANGED <<x, y>>'],
    'initial-other-element-fails-early': ['x = 0 /\\ [i \\in {0, 1} |-> i = 0 \\/ x = "a"][0] /\\ y = 0', 'UNCHANGED <<x, y>>'],
    'initial-infinite': ['x \\in {1, 2} /\\ [i \\in Nat |-> y = i][0]', 'UNCHANGED <<x, y>>'],
    'initial-recursive': ['x \\in {1, 2} /\\ LET f[i \\in {0, 1}] == IF i = 0 THEN y = 0 ELSE f[i - 1] IN f[1]', 'UNCHANGED <<x, y>>'],
    'initial-subset': ['x \\in {1, 2} /\\ [i \\in SUBSET {1} |-> y = 0][{1}]', 'UNCHANGED <<x, y>>'],
    'initial-except': ['x = 0 /\\ [[i \\in Nat |-> y = i] EXCEPT ![0] = TRUE][1]', 'UNCHANGED <<x, y>>'],
  }).map(([n, [init, next]]) => ({ name: 'applied-formula-' + n, cfg: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n',
    tla: m('AppliedFormula', 'Integers', `VARIABLES x, y\nInit == ${init}\nNext == ${next}`) })),
  // values that a compiled action left unevaluated: a recursive function that is used whole (one that is
  // only applied is not built), and a lazy filter inside an EXCEPT or in the domain of a function
  ...Object.entries({
    'function-assigned': "Sums(s) == LET f[i \\in 1..2] == IF i = 1 THEN s[1] ELSE f[i - 1] + s[i] IN f\nStep == x' = Sums(x)",
    'function-inside': "f[i \\in 1..2] == IF i = 1 THEN y ELSE f[i - 1]\nStep == x' = [x EXCEPT ![1] = {f, <<1, 1>>}]",
    'function-subsets': "f[i \\in 1..2] == IF i = 1 THEN y ELSE f[i - 1]\nStep == x' = SUBSET {f}",
    'function-bag': "f[i \\in 1..2] == IF i = 1 THEN y + 1 ELSE f[i - 1]\nStep == IsABag(f) /\\ x' = x",
    'function-argument': "RECURSIVE S(_, _)\nS(g, n) == IF n = 0 THEN 0 ELSE g[n] + S(g, n - 1)\n"
      + "Step == LET f[i \\in 0..100000] == IF i = 0 THEN y ELSE f[i - 1] IN x' = <<S(f, 2), 1>>",
    'filter-in-except': "Step == x' = [x EXCEPT ![1] = {t \\in SUBSET {1, 2} : y' \\in t}]",
    'filter-in-domain': "Step == x' = [k \\in {{t \\in SUBSET {1, 2} : y' \\in t}} |-> 1]",
  }).map(([n, step]) => ({ name: 'unevaluated-' + n, cfg: INV,
    tla: m('Unevaluated', 'Naturals, Bags', `VARIABLES x, y\n${step}\nInit == x = <<1, 1>> /\\ y = 0\nNext == y < 3 /\\ y' = y + 1 /\\ Step\nInv == TRUE`) })),
  // a function that a name keeps has the domain of the state it is applied in
  ...Object.entries({
    'domain-grows': ["Same(f) == f[0] = 0 /\\ f' = f", '0', 'Same([i \\in 0..x |-> 0])'],
    'domain-shrinks': ["f[i \\in 0..(2 - x)] == IF i = 0 THEN 0 ELSE f[i - 1]\nOp(g) == g[2] + g[2]'", 'Op(f)', "y' = 0"],
    'domain-of-next-state': ["Op(f) == x' \\in 0..2 /\\ f[x'] = 2", '0', "ENABLED Op([i \\in 0..x' |-> i])"],
  }).map(([n, [defs, y, step]]) => ({ name: 'lazy-function-' + n, cfg: 'INIT Init\nNEXT Next\nPROPERTY Prop\n',
    tla: m('LazyFunction', 'Naturals', `VARIABLES x, y\n${defs}\nInit == x = 0 /\\ y = 0\nNext == x' \\in 0..2 /\\ y' = ${y}\nProp == [][${step}]_x`) })),
  // names that stand for primed expressions
  ...Object.entries({
    'unshared-let': "f[i \\in 1..2] == IF i = 1 THEN x ELSE f[i - 1]\n"
      + "Next == x < 3 /\\ x' = x + 1 /\\ LET r == {f} IN r # {} /\\ (x < 9 => \\E g \\in r : y' = (x - g[1])')",
    'unshared-argument': "f[i \\in 1..2] == IF i = 1 THEN y ELSE f[i - 1]\nSend(q, v) == v.n >= 0 /\\ q' = v\nNext == y' = y /\\ Send(x, [a |-> f, n |-> y])",
    'deep': "L0(a, b, c) == Len(SelectSeq(<<2>>, LAMBDA i : i = a + b + c))\n"
      + Array.from({ length: 20 }, (_, i) => `L${i + 1}(a, b, c) == L${i}(a + 0, b + 0, c + 0)\n`).join('') + "Next == x' \\in 0..2 /\\ y' = L20(x', y, y)",
    'domain-action': "Set(q, a, b) == q' = a + b\nOp(f) == x' \\in 0..2 /\\ Set(y, f[0], f'[x'])\nNext == Op([i \\in 0..x |-> i])",
    'domain-expression': "Two(a, b) == Len(SelectSeq(<<a>>, LAMBDA i : i # b))\nOp(f) == x' \\in 0..2 /\\ y' = Two(f[0], f'[x'])\nNext == Op([i \\in 0..x |-> i])",
  }).map(([n, next]) => ({ name: 'primed-name-' + n, cfg: INV,
    tla: m('PrimedName', 'Naturals, Sequences', `VARIABLES x, y\nInit == x = 0 /\\ y = 0\n${next}\nInv == y = 0`) })),
];
