// Small specifications whose output is compared with Java TLC's, line by line: what it prints for a value,
// in which order, and how it words an error. test/print.test.ts runs them.
//
// A case gives its root module `T` (`tla`), further modules (`also`), its configuration (`cfg`, by default
// INIT Init and NEXT Next), more arguments (`args`) and files to put beside the module (`files`). With `out`
// the file of that name, which the run writes, is compared instead of the output.
// expected.json holds, per case, what TLC printed (`java -cp tla2tools.jar:CommunityModules-deps.jar tlc2.TLC
// -workers 1 -config T.cfg T.tla` plus `args`) without the lines `noise` matches, and TLC's exit status as
// the last line.
export const noise = /^(TLC2 Version|Checking temporal properties for |Finished checking temporal properties |Running |Parsing file |Semantic processing of module |Linting of module |Starting\.\.\. |Computing initial states|Computed \d+ initial states|Finished computing initial states|Model checking completed|Progress\(|The depth of the complete state graph|The average outdegree|Finished in |Trace exploration spec path|CounterExample written|  Estimates of the probability|  because two distinct states|  calculated \(optimistic\)|  based on the actual fingerprints|Picked up |$)/;
export const cases = [
  {
    name: 'strings-printed',
    tla: String.raw`---- MODULE T ----
EXTENDS TLC
VARIABLE x
ASSUME PrintT({"b","a","c"})
ASSUME PrintT({"z","y","s","f","e","d","i","j","n","m","p","w","v","t","g"})
ASSUME PrintT(CHOOSE s \in {"zz","b","a"} : TRUE)
ASSUME PrintT(CHOOSE s \in {"zz","seq","val"} : TRUE)
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'strings-in-a-trace',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Naturals
VARIABLE x, y
Init == x = {"b", "a", "c", "Nat", "n", "level", "state", "action", "name", "id", "error", "queue"} /\ y = 0
Next == x' = [state |-> 1, action |-> 2, name |-> 3, zeta |-> 4, id |-> 5, b |-> 6, a |-> 7] /\ y' = 1
Inv == y = 0
====
`,
  },
  {
    name: 'strings-made-during-the-search',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Naturals, Sequences, TLC
VARIABLE x, y
Init == x = <<>> /\ y = 0
Next == \/ /\ Len(x) < 3 /\ y = 0
           /\ x' = Append(x, ToString(Len(x)) \o "k") /\ y' = y
        \/ /\ Len(x) = 3 /\ y = 0
           /\ x' = {x[1], x[2], x[3], "name", "id", "zk", "0"} /\ y' = 1
Inv == y = 0
====
`,
  },
  {
    name: 'strings-that-are-tokens',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    tla: String.raw`---- MODULE T ----
VARIABLE x
Init == x = {"MODULE", "----", "T", "x", "VARIABLE", "Init", "==", "=", "zz", "{", "}", "TRUE", "FALSE", "STRING", "\\in", "/\\"}
Next == x' = {"y"}
Inv == x # {"y"}
====
`,
  },
  {
    name: 'strings-of-three-modules',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Ta, Naturals
VARIABLE x
J == INSTANCE Tb
Init == x = {"r1", "a2", "b2", "a1", "b1", "tok"}
Next == x' = {CHOOSE s \in x : TRUE} \cup J!BSet \cup ASet
Inv == x = {"r1", "a2", "b2", "a1", "b1", "tok"}
====
`,
    also: {
      Ta: String.raw`---- MODULE Ta ----
ASet == {"a1", "a2", "b1"}
tok == 1
====
`,
      Tb: String.raw`---- MODULE Tb ----
BSet == {"b1", "b2"}
====
`,
    },
  },
  {
    name: 'strings-choose-with-model-values',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nCONSTANTS C = {m1, m2}\n D = "g"\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
CONSTANTS C, D
VARIABLE x
Init == x = CHOOSE s \in {"u", "v", "w", "m1", "cfg", "a"} : TRUE
Next == x' = CHOOSE s \in ({"out", "e", "d", "f", "g", D} \ {x}) : TRUE
Inv == x # "g"
====
`,
  },
  {
    name: 'strings-of-a-standard-module',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Bags, TLC, FiniteSets
VARIABLE x
Init == x = SetToBag({"B1", "elt", "f", "zz", "aa"})
Next == x' = [type |-> "T", S |-> "S", s |-> "s", i |-> "i", out |-> "o", val |-> "v"]
Inv == DOMAIN x = {"B1", "elt", "f", "zz", "aa"}
====
`,
  },
  {
    name: 'strings-sorted',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    tla: String.raw`---- MODULE T ----
EXTENDS TLC, Sequences
VARIABLE x, y
Init == x = SortSeq(<<"d", "e", "f", "g", "zz", "a", "b">>, LAMBDA p, q : p = "zz" \/ (q # "zz" /\ p = "a")) /\ y = 0
Next == x' = {<<s, t>> \in {"w", "v", "u"} \X {"t", "s"} : s # t} /\ y' = 1
Inv == y = 0
====
`,
  },
  {
    name: 'strings-in-a-dump',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    args: ['-dump', 'T.dump'],
    out: 'T.dump',
    tla: String.raw`---- MODULE T ----
EXTENDS Naturals, Sequences, FiniteSets
VARIABLE pc
Procs == {"p2", "p1", "seq", "s", "t"}
Init == pc = [p \in Procs |-> "idle"]
Next == \E p \in Procs : pc[p] = "idle" /\ pc' = [pc EXCEPT ![p] = "done"]
Inv == Cardinality({p \in Procs : pc[p] = "done"}) < 2
====
`,
  },
  {
    // TLC evaluates the constant definitions before it makes the names of its TLCGet("config") record
    // and the like ("name", "id", "mode", "queue"), and the others after
    name: 'strings-of-a-constant-definition',
    files: { 'in.json': '{"zeta": 1, "name": 2, "tlcState": 3, "id": 4, "error": 5, "count": 6, "alpha": 7, "mode": 8}\n' },
    tla: String.raw`---- MODULE T ----
EXTENDS TLC, Json, Sequences, Naturals
VARIABLE x
J == JsonDeserialize("in.json")
ASSUME PrintT(DOMAIN J)
ASSUME PrintT({ToString(i) \o "q" : i \in 1..2} \cup {"q" \o "ueue", "al" \o "pha", "wor" \o "ker", "na" \o "me"})
Init == x = CHOOSE k \in DOMAIN J \ {"zeta", "tlcState", "error"} : TRUE
Next == UNCHANGED x
Inv == x # "name"
====
`,
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
  },
  {
    name: 'numeral-too-big',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
ASSUME PrintT(-2147483648)
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'numeral-largest',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
ASSUME PrintT(<<2147483647, -2147483647, -2147483647 - 1, \h7FFFFFFF, \o17777777777, 00000000002147483647>>)
ASSUME PrintT((-2147483647 - 1) \div 2)
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'numeral-too-big-not-used',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
NotUsed == LET z == \h80000000 IN z
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    // TLC does not look at a proof, at USE or at an ASSUME ... PROVE
    name: 'numeral-in-a-proof',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
USE 3000000000 > 1
THEOREM A == ASSUME NEW n \in Nat, n > 3000000001 PROVE n > 2.5
THEOREM B == TRUE
<1> DEFINE big == 3000000002
<1>1. big > 1.5 OBVIOUS
<1>2. PICK z \in {3000000003} : TRUE OBVIOUS
<1> QED BY <1>1
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'numeral-in-a-theorem-with-a-proof',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
USE 3000000000 > 1
THEOREM B == 3000000001 > 1
<1>1. 3000000002 > 1.5 OBVIOUS
<1> QED BY <1>1
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'numeral-decimal',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC, Reals
VARIABLE x
A == 2147483647
B == 0.5 + 3000000000
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'numeral-definitions-before-assumptions',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
THEOREM 3000000004 > 0
ASSUME 3000000001 > 0
B == 3000000003
A == 3000000002
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'numeral-of-an-extended-module',
    also: { U: '---- MODULE U ----\nQ == 12345678901234567890123\n====\n' },
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC, U
VARIABLE x
A == 3000000002
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'numeral-before-the-configuration',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Nope\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
A == 3000000002
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'numeral-in-the-configuration',
    cfg: 'INIT Init\nNEXT Next\nCONSTANT c = 3000000007\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
CONSTANT c
VARIABLE x
Init == x = c
Next == UNCHANGED x
====
`,
  },
  {
    name: 'div-overflow',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
ASSUME PrintT((-2147483647 - 1) \div (-1))
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'csv-read',
    files: { 'd.csv': 'a,b,c\n1,2,3\n4,,6,7\n', 'e.csv': '1,2,3', 'f.csv': '1,2\r\n3,4,\r\n' },
    tla: String.raw`---- MODULE T ----
EXTENDS TLC, CSV, Sequences
VARIABLE x
ASSUME PrintT(CSVRead(<<"a", "b", "c">>, ",", "d.csv")[3])
ASSUME PrintT(CSVRead(<<"k", "v">>, ",", "e.csv"))
ASSUME PrintT(CSVRead(<<"v", "k">>, ",", "f.csv"))
ASSUME PrintT(CSVRead(<<"k">>, ",", "none.csv"))
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'write-ioserialize-no-directory',
    tla: String.raw`---- MODULE T ----
EXTENDS TLC, IOUtils
VARIABLE x
ASSUME IOSerialize(<<1, 2>>, "none/sub/a.bin", TRUE)
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'write-ioserialize-in-an-invariant',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Naturals, TLC, IOUtils
VARIABLE x
Init == x = 0
Next == x < 2 /\ x' = x + 1
Inv == x < 1 \/ IOSerialize(x, "none/a.bin", FALSE)
====
`,
  },
  {
    name: 'write-ioserialize-to-a-directory',
    also: { U: '---- MODULE U ----\n====\n' },
    tla: String.raw`---- MODULE T ----
EXTENDS TLC, IOUtils
VARIABLE x
ASSUME PrintT(IOSerialize(<<1, 2>>, "U.tla/a.bin", TRUE))
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'write-serialize-no-directory',
    tla: String.raw`---- MODULE T ----
EXTENDS TLC, IOUtils
VARIABLE x
O(o) == [format |-> "TXT", charset |-> "UTF-8", openOptions |-> o]
R(r) == PrintT(r.exitValue) /\ PrintT(r.stdout) /\ PrintT(r.stderr)
ASSUME R(Serialize("abc", "none/a.txt", O(<<"WRITE", "CREATE", "TRUNCATE_EXISTING">>)))
ASSUME R(Serialize("abc", "none/sub/a.txt", O(<<"WRITE", "CREATE", "APPEND">>)))
ASSUME R(Serialize("abc", "a.txt", O(<<"WRITE", "CREATE", "APPEND">>)))
ASSUME R(Deserialize("a.txt", [format |-> "TXT", charset |-> "UTF-8"]))
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'write-csv-no-directory',
    tla: String.raw`---- MODULE T ----
EXTENDS TLC, CSV
VARIABLE x
ASSUME PrintT(CSVWrite("%1$s", <<1>>, "a.csv"))
ASSUME PrintT(CSVWrite("%1$s", <<1>>, "none/a.csv"))
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'write-csv-record-no-directory',
    tla: String.raw`---- MODULE T ----
EXTENDS TLC, CSV
VARIABLE x
ASSUME CSVWriteRecord([a |-> 1], ",", TRUE, "none/a.csv")
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'write-json-and-cbor-make-the-directory',
    tla: String.raw`---- MODULE T ----
EXTENDS TLC, Json, CBOR
VARIABLE x
ASSUME PrintT(JsonSerialize("d1/sub/a.json", <<1>>))
ASSUME PrintT(ndJsonSerialize("d2/a.json", <<[a |-> 1]>>))
ASSUME PrintT(CBORSerialize("d3/a.cbor", <<1>>))
ASSUME PrintT(<<JsonDeserialize("d1/sub/a.json"), ndJsonDeserialize("d2/a.json"), CBORDeserialize("d3/a.cbor")>>)
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'wrapped-printt',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC, Sequences
VARIABLE x
L == [i \in 1..30 |-> i * 1000]
LS == {i * 1000 : i \in 1..30}
R == [alpha |-> L, beta |-> [gamma |-> LS, delta |-> "a string"], eps |-> <<1, 2, 3>>]
ASSUME PrintT(L)
ASSUME PrintT(R)
ASSUME PrintT(<<"a long string a long string a long string a long string", "a long string a long string a long string">>)
ASSUME PrintT("a long string a long string a long string a long string a long string a long string a long string")
ASSUME PrintT(<<[a |-> 1, b |-> "two", c |-> {3}, d |-> <<4>>], [a |-> 1, b |-> "two", c |-> {3}, d |-> <<4>>], [a |-> 11111, b |-> "two two", c |-> {3, 33}]>>)
ASSUME PrintT([i \in 1..3 |-> [j \in 1..3 |-> {i, j, 100000 * i, 200000 * j, 300000}]])
ASSUME PrintT({<<i, j>> : i, j \in 1..5})
ASSUME PrintT([i \in LS |-> i])
ASSUME PrintT(ToString(L))
ASSUME PrintT(<<1, 2, 3>>)
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'wrapped-print',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC, Sequences
VARIABLE x
L == [i \in 1..30 |-> i * 1000]
ASSUME Print("label", L) = L
ASSUME Print(L, TRUE)
ASSUME Print(L, L) = L
ASSUME Print(<<"a long string a long string a long string a long string", "a long string a long string a long string">>, {i * 1000 : i \in 1..30}) # {}
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'wrapped-assert',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC, Sequences
VARIABLE x
ASSUME Assert(FALSE, [i \in 1..30 |-> i * 1000])
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'wrapped-in-messages',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC, Sequences
VARIABLE x
L == [i \in 1..30 |-> i * 1000]
F == [i \in {j * 1000 : j \in 1..30} |-> i]
Init == x = 0
Next == x < 4 /\ x' = x + 1
Inv == x = 1 => SubSeq(L, 1, 99) = <<>>
====
`,
  },
  {
    name: 'wrapped-function-application',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC, Sequences
VARIABLE x
F == [i \in {j * 1000 : j \in 1..30} |-> i]
ASSUME F[99] = 0
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'wrapped-argument-error',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC, Sequences
VARIABLE x
L == [i \in 1..30 |-> i * 1000]
ASSUME L @@ {k * 1000 : k \in 1..30} = L
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'sets-of-subsets',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
ASSUME PrintT(SUBSET (1..2))
ASSUME PrintT(SUBSET {"b", "a", "c"})
ASSUME PrintT(SUBSET (1..6))
ASSUME PrintT(SUBSET (1..7))
ASSUME PrintT(SUBSET {1, 2, 3, 5, 7, 11, 13})
ASSUME PrintT(SUBSET {})
ASSUME PrintT(SUBSET SUBSET (1..2))
ASSUME PrintT(SUBSET ((1..2) \X (1..2)))
ASSUME PrintT(SUBSET [1..2 -> 1..2])
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'sets-of-tuples-functions-records',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
ASSUME PrintT((2..3) \X (1..2))
ASSUME PrintT({"a", "b"} \X {TRUE, FALSE} \X (1..2))
ASSUME PrintT((1..50) \X (1..40))
ASSUME PrintT([2..3 -> 1..2])
ASSUME PrintT([{"a", "b"} -> BOOLEAN])
ASSUME PrintT([1..11 -> 1..2])
ASSUME PrintT([a: 1..2, b: {"x", "y"}])
ASSUME PrintT([a: 1..50, b: 1..40])
ASSUME PrintT([{} -> 1..2])
ASSUME PrintT([1..2 -> {}])
ASSUME PrintT((1..2) \X {})
ASSUME PrintT([a: {}, b: 1..2])
ASSUME PrintT([1..2 -> SUBSET (1..2)])
ASSUME PrintT(SUBSET (1..2) \X SUBSET (1..2))
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'sets-empty-interval',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
ASSUME PrintT(1..0)
ASSUME PrintT(3..2)
ASSUME PrintT(DOMAIN <<>>)
ASSUME PrintT(<<1..0, 5..5, {}, [a |-> 7..3]>>)
ASSUME PrintT(ToString(1..0))
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  {
    name: 'sets-in-a-state',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x, y
Init == x = SUBSET (1..8) /\ y = 2..1
Next == x' = [1..11 -> 1..2] /\ y' = [1..2 -> 1..2]
Inv == x = SUBSET (1..8)
====
`,
  },
  {
    name: 'sets-in-a-message',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, TLC
VARIABLE x
ASSUME SUBSET (1..2) @@ <<1>> = <<1>>
Init == x = 0
Next == UNCHANGED x
====
`,
  },
  // issue 141: a width, precision or argument index of a format that is not an int is refused, as Java's
  // Formatter refuses it, before anything is formatted: in an ALIAS, in CSVWrite and in IOExecTemplate
  ...Object.entries({ width: '%18446744073709551615s', precision: '%s = %.2147483648s', index: '%9999999999$s', 'after-a-missing-argument': '%3$s %2147483648s' })
    .map(([n, f]) => ({ name: 'format-number-too-big-alias-' + n, cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\nALIAS Alias\n',
      tla: `---- MODULE T ----\nEXTENDS Naturals\nVARIABLE x\nInit == x = 0\nNext == x' = x + 1\nInv == x = 0\nAlias == [_format |-> "${f}", x |-> x]\n====\n` })),
  ...Object.entries({ csv: 'CSVWrite("%s %2147483648s", <<1, 2>>, "out.csv")', exec: 'IOExecTemplate(<<"echo", "%.99999999999s">>, <<"a">>).exitValue = 0',
    'exec-with-environment': 'IOEnvExecTemplate([A |-> "1"], <<"echo", "%9999999999$s">>, <<"a">>).exitValue = 0' })
    .map(([n, e]) => ({ name: 'format-number-too-big-' + n, tla: `---- MODULE T ----\nEXTENDS CSV, IOUtils\nVARIABLE x\nASSUME ${e}\nInit == x = 0\nNext == UNCHANGED x\n====\n` })),
  // issue 144: [{} -> S] is {<<>>} whatever S is, also when S cannot be enumerated: printed, compared,
  // counted, enumerated and kept in a state as that set
  {
    name: 'empty-domain-function-sets',
    cfg: 'INIT Init\nNEXT Next\nINVARIANT Inv\n',
    tla: String.raw`---- MODULE T ----
EXTENDS Integers, Sequences, FiniteSets, TLC
VARIABLES x, y, n
S == [{} -> Nat]
ASSUME PrintT(<<S, [{} -> STRING], [{} -> Seq({1})], [{} -> Int], [{} -> SUBSET Nat], [{} -> [{} -> Nat]]>>)
ASSUME PrintT(<<Cardinality(S), Cardinality([{} -> STRING]), ToString(S), CHOOSE f \in S : TRUE>>)
ASSUME PrintT(<<S \cup {<<1>>}, S \ {<<>>}, SUBSET S, UNION {S}, S \X {1}, [a : S], [S -> {1, 2}]>>)
ASSUME PrintT(<<{f : f \in S}, {f \in S : TRUE}, S = {<<>>}, {<<>>} = S, S = [{} -> Int], S = [{} -> {}], S = [{1} -> Nat], S = {}>>)
ASSUME PrintT(<<S \subseteq {<<>>}, {<<>>} \subseteq S, S \in SUBSET S, S \in {{<<>>}}, {<<>>} \in {S}, <<>> \in S, <<1>> \in S>>)
ASSUME PrintT({[{} -> Nat], [{1} -> {0, 1}]} \cup {{<<0>>, <<1>>, <<2>>}, [{} -> Nat]})
Init == /\ x \in S
        /\ y \in {[{} -> Nat], {<<>>}, [{} -> STRING], [{} -> Seq({1})], [{} -> Int]}
        /\ n = 0
Next == /\ n < 3
        /\ n' = n + 1
        /\ x' = RandomElement([{} -> Nat])
        /\ y' \in {{<<>>}, [{} -> Nat]}
Inv == /\ Cardinality(S) = 1 /\ S = {<<>>} /\ Cardinality({S, {<<1>>}}) = 2
       /\ x \in S /\ y = S /\ \A f \in S : DOMAIN f = {}
       /\ n < 2
====
`,
  },
  ...[['', ''], ['-kept', 'CONSTRAINT Always\n']].map(([n, more]) => ({
    // 300 actions: the graph of the check keeps the action of a step in two bytes, and the counterexample
    // names two actions past the 256th (A281 and A299, the only ones enabled); with the states not kept,
    // and kept
    name: 'liveness-many-actions' + n,
    cfg: 'SPECIFICATION Spec\nPROPERTY Prop\n' + more,
    tla: `---- MODULE T ----
EXTENDS Naturals
VARIABLE x
Init == x = 0
${Array.from({ length: 300 }, (_, k) => `A${k + 1} == ` + (k + 1 === 281 ? "x = 0 /\\ x' = 1" : k + 1 === 299 ? "x = 1 /\\ x' = 0" : "x = 9 /\\ x' = x")).join('\n')}
Next == ${Array.from({ length: 300 }, (_, k) => `A${k + 1}`).join(' \\/ ')}
Spec == Init /\\ [][Next]_x /\\ WF_x(Next)
Prop == <>(x = 7)
Always == TRUE
====
`,
  })),
];
