// End-to-end tests of the programmatic API on small in-memory specifications. Expected numbers were
// produced by the reference Java TLC (tla2tools 1.8.0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, checkAsync, conform, fmt, init, TlaError, translatePlusCal } from '../wasm/everystate.mjs';

const DIEHARD = `---- MODULE DieHard ----
EXTENDS Naturals
VARIABLES big, small
TypeOK == small \\in 0..3 /\\ big \\in 0..5
Init == big = 0 /\\ small = 0
FillSmall == small' = 3 /\\ big' = big
FillBig == big' = 5 /\\ small' = small
EmptySmall == small' = 0 /\\ big' = big
EmptyBig == big' = 0 /\\ small' = small
Min(m, n) == IF m < n THEN m ELSE n
SmallToBig == /\\ big' = Min(big + small, 5)
              /\\ small' = small - (big' - big)
BigToSmall == /\\ small' = Min(big + small, 3)
              /\\ big' = big - (small' - small)
Next == FillSmall \\/ FillBig \\/ EmptySmall \\/ EmptyBig \\/ SmallToBig \\/ BigToSmall
Spec == Init /\\ [][Next]_<<big, small>>
NotSolved == big # 4
====`;

test('DieHard: invariant violation with the shortest trace', () => {
  const { result, model } = check({ root: 'DieHard', modules: { DieHard: DIEHARD }, config: 'SPECIFICATION Spec\nINVARIANTS TypeOK NotSolved' });
  assert.equal(result.status, 'invariant');
  assert.equal(result.name, 'NotSolved');
  assert.deepEqual([result.generated, result.distinct, result.queue, result.depth], [73, 14, 1, 7]);
  assert.deepEqual(result.trace!.map(t => t.action?.name ?? 'Init'), ['Init', 'FillBig', 'BigToSmall', 'EmptySmall', 'BigToSmall', 'FillBig', 'BigToSmall']);
  const last = result.trace!.at(-1)!.state;
  assert.equal(fmt(last[model.vars.findIndex(v => v.name === 'big')]), '4');
});

test('DieHard: full state space without the puzzle invariant', () => {
  const { result } = check({ root: 'DieHard', modules: { DieHard: DIEHARD }, config: 'SPECIFICATION Spec\nINVARIANT TypeOK' });
  assert.equal(result.status, 'ok');
  assert.deepEqual([result.generated, result.distinct, result.queue], [97, 16, 0]);
});

test('deadlock is reported unless disabled', () => {
  const spec = `---- MODULE D ----\nEXTENDS Naturals\nVARIABLE x\nInit == x = 0\nNext == x < 3 /\\ x' = x + 1\n====`;
  const cfg = 'INIT Init\nNEXT Next';
  const a = check({ root: 'D', modules: { D: spec }, config: cfg });
  assert.equal(a.result.status, 'deadlock');
  assert.equal(a.result.trace!.length, 4);
  const b = check({ root: 'D', modules: { D: spec }, config: cfg, deadlock: false });
  assert.equal(b.result.status, 'ok');
  assert.deepEqual([b.result.generated, b.result.distinct], [4, 4]);
});

test('liveness: weak fairness lets the counter loop forever below 3', () => {
  const spec = `---- MODULE L ----
EXTENDS Naturals
VARIABLE x
vars == <<x>>
Init == x = 0
Up == x < 2 /\\ x' = x + 1
Back == x = 2 /\\ x' = 1
Next == Up \\/ Back
Spec == Init /\\ [][Next]_vars /\\ WF_vars(Next)
ReachesThree == <>(x = 3)
ReachesTwo == <>(x = 2)
====`;
  const bad = check({ root: 'L', modules: { L: spec }, config: 'SPECIFICATION Spec\nPROPERTY ReachesThree' });
  assert.equal(bad.result.status, 'liveness');
  assert.deepEqual(bad.result.trace!.map(t => fmt(t.state[0])), ['0', '1', '2']);
  assert.equal(bad.result.loopTo, 1);
  assert.equal(bad.result.loopAction?.name, 'Back');
  const good = check({ root: 'L', modules: { L: spec }, config: 'SPECIFICATION Spec\nPROPERTY ReachesTwo' });
  assert.equal(good.result.status, 'ok');
});

test('constants, model values, symmetry and records', () => {
  const spec = `---- MODULE S ----
EXTENDS Naturals, FiniteSets, TLC
CONSTANTS Procs, None
VARIABLES owner, waiting
Init == owner = None /\\ waiting = {}
Request(p) == p \\notin waiting /\\ owner # p /\\ waiting' = waiting \\cup {p} /\\ UNCHANGED owner
Grant(p) == owner = None /\\ p \\in waiting /\\ owner' = p /\\ waiting' = waiting \\ {p}
Release(p) == owner = p /\\ owner' = None /\\ UNCHANGED waiting
Next == \\E p \\in Procs : Request(p) \\/ Grant(p) \\/ Release(p)
Spec == Init /\\ [][Next]_<<owner, waiting>>
Mutex == Cardinality({p \\in Procs : owner = p}) <= 1
Sym == Permutations(Procs)
====`;
  const cfg = 'SPECIFICATION Spec\nCONSTANTS Procs = {p1, p2, p3}\n None = None\nINVARIANT Mutex\n';
  const plain = check({ root: 'S', modules: { S: spec }, config: cfg });
  const sym = check({ root: 'S', modules: { S: spec }, config: cfg + 'SYMMETRY Sym\n' });
  assert.equal(plain.result.status, 'ok');
  assert.equal(sym.result.status, 'ok');
  assert.deepEqual([plain.result.generated, plain.result.distinct], [49, 20]);
  assert.deepEqual([sym.result.generated, sym.result.distinct], [19, 7]);
});

test('errors: unknown operator and missing constant', () => {
  assert.throws(() => check({ root: 'E', modules: { E: '---- MODULE E ----\nVARIABLE x\nInit == x = Foo\nNext == x\' = x\n====' }, config: 'INIT Init\nNEXT Next' }), /Unknown operator/);
  assert.throws(() => check({ root: 'E', modules: { E: '---- MODULE E ----\nCONSTANT C\nVARIABLE x\nInit == x = C\nNext == x\' = x\n====' }, config: 'INIT Init\nNEXT Next' }), /not assigned a value/);
});

test('simulate: random behaviours instead of the whole state space', () => {
  const input = { root: 'DieHard', modules: { DieHard: DIEHARD }, config: 'SPECIFICATION Spec\nINVARIANTS TypeOK NotSolved' };
  const a = check({ ...input, simulate: { traces: 2000, seed: 7 } });
  assert.equal(a.result.status, 'invariant');
  assert.equal(a.result.name, 'NotSolved');
  assert.deepEqual([a.result.mode, a.result.seed, a.result.aril, a.result.distinct, a.result.queue], ['simulate', 7, 0, -1, -1]);
  assert.ok(a.result.traces! >= 1 && a.result.traces! <= 2000 && a.result.generated > 1);
  // the trace starts in the initial state, ends in the violation, and every step is one of the actions
  const big = a.model.vars.findIndex(v => v.name === 'big'), small = a.model.vars.findIndex(v => v.name === 'small');
  const trace = a.result.trace!;
  assert.deepEqual([trace[0].action, trace[0].state[big], trace[0].state[small]], [null, '0', '0']);
  assert.equal(trace.at(-1)!.state[big], '4');
  const step: Record<string, (b: number, s: number) => [number, number]> = {
    FillSmall: b => [b, 3], FillBig: (_, s) => [5, s], EmptySmall: b => [b, 0], EmptyBig: (_, s) => [0, s],
    SmallToBig: (b, s) => [Math.min(b + s, 5), s - (Math.min(b + s, 5) - b)], BigToSmall: (b, s) => [b - (Math.min(b + s, 3) - s), Math.min(b + s, 3)],
  };
  for (let i = 1; i < trace.length; i++) {
    const prev = trace[i - 1].state, cur = trace[i].state;
    assert.deepEqual(step[trace[i].action!.name](Number(prev[big]), Number(prev[small])), [Number(cur[big]), Number(cur[small])]);
  }
  // the same seed repeats the run; without one, the seed used is reported
  assert.deepEqual(check({ ...input, simulate: { traces: 2000, seed: 7 } }).result, a.result);
  const free = check({ ...input, simulate: { traces: 2000 } }).result;
  assert.ok(Number.isSafeInteger(free.seed));
  assert.deepEqual(check({ ...input, simulate: { traces: 2000, seed: free.seed } }).result, free);

  // a model without errors: `true` generates the default 1000 behaviours of at most 100 steps
  const ok = check({ root: 'DieHard', modules: { DieHard: DIEHARD }, config: 'SPECIFICATION Spec\nINVARIANT TypeOK', simulate: true });
  assert.deepEqual([ok.result.status, ok.result.mode, ok.result.traces, ok.result.depth], ['ok', 'simulate', 1000, 101]);
  assert.ok(ok.result.generated > 100_000);
  const short = check({ root: 'DieHard', modules: { DieHard: DIEHARD }, config: 'SPECIFICATION Spec\nINVARIANT TypeOK', simulate: { traces: 3, depth: 2, seed: 1 } });
  assert.deepEqual([short.result.traces, short.result.depth], [3, 3]);
  // exhaustive results carry no simulation fields
  assert.equal(check(input).result.mode, undefined);
});

// The exit status comes from the engine (the field `exit` of what it returns); a module built before
// that has none, and the command says so.
// (Asked of the file and not of check(): a wrapper that loses the field must fail these tests.)
const wasmExit = readFileSync(new URL('../wasm/everystate.wasm', import.meta.url)).includes('"exit":');
const skipExit = wasmExit ? false : 'wasm/everystate.wasm was built before the exit status (sh wasm/build.sh)';

test('the WebAssembly command exits 151 for a configuration error and 150 for a parse error, as the native binary does', { skip: skipExit }, async () => {
  const { spawnSync } = await import('node:child_process');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'everystate-wasm-cli-'));
  fs.writeFileSync(path.join(dir, 'Ok.tla'), '---- MODULE Ok ----\nVARIABLE x\nInit == x = 0\nNext == x\' = x\n====\n');
  fs.writeFileSync(path.join(dir, 'Ok.cfg'), 'INIT Missing\nNEXT Next\n');
  fs.writeFileSync(path.join(dir, 'Bad.tla'), '---- MODULE Bad ----\nInit == == 1\n====\n');
  fs.writeFileSync(path.join(dir, 'Bad.cfg'), 'INIT Init\nNEXT Init\n');
  const cli = path.resolve(import.meta.dirname, '../wasm/cli.mjs');
  assert.equal(spawnSync(process.execPath, [cli, 'Ok.tla'], { cwd: dir }).status, 151);
  assert.equal(spawnSync(process.execPath, [cli, 'Bad.tla'], { cwd: dir }).status, 150);
  fs.rmSync(dir, { recursive: true, force: true });
});

// TLC: 14 for a false Assert (2 states generated, 2 distinct), 12 for the invariant (41 and 41). The
// command had a table of its own that knew the status by its name only, and ended with 255 for the first.
test('the WebAssembly command ends with the exit status of the engine, which is TLC\'s', { skip: skipExit }, async () => {
  const { spawnSync } = await import('node:child_process');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'everystate-wasm-exit-'));
  const assertSpec = '---- MODULE A ----\nEXTENDS Naturals, TLC\nVARIABLE x\nInit == x = 0\nNext == x\' = (x + 1) % 3 /\\ Assert(x < 1, "boom")\n====\n';
  const inv = '---- MODULE Inv ----\nEXTENDS Naturals\nVARIABLE x\nInit == x = 0\nNext == x\' = (x + 1) % 50\nSmall == x < 40\n====\n';
  fs.writeFileSync(path.join(dir, 'A.tla'), assertSpec);
  fs.writeFileSync(path.join(dir, 'A.cfg'), 'INIT Init\nNEXT Next\n');
  fs.writeFileSync(path.join(dir, 'Inv.tla'), inv);
  fs.writeFileSync(path.join(dir, 'Inv.cfg'), 'INIT Init\nNEXT Next\nINVARIANT Small\n');
  const cli = path.resolve(import.meta.dirname, '../wasm/cli.mjs');
  const run = (spec: string) => {
    const r = spawnSync(process.execPath, [cli, spec], { cwd: dir, encoding: 'utf8' });
    const o = JSON.parse(r.stdout);
    return [r.status, o.status, o.generated, o.distinct];
  };
  try {
    assert.deepEqual(run('A.tla'), [14, 'error', 2, 2]);
    assert.deepEqual(run('Inv.tla'), [12, 'invariant', 41, 41]);
    // the same from the API, and on the error that is thrown for a specification that cannot be checked
    assert.equal(check({ root: 'A', modules: { A: assertSpec }, config: 'INIT Init\nNEXT Next' }).result.exit, 14);
    assert.equal(check({ root: 'Inv', modules: { Inv: inv }, config: 'INIT Init\nNEXT Next\nINVARIANT Small' }).result.exit, 12);
    assert.throws(() => check({ root: 'Inv', modules: { Inv: inv }, config: 'INIT Missing\nNEXT Next' }), (e: any) => e instanceof TlaError && e.exit === 151);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// The command went on without the options it does not have: `-simulate num=3 -depth 5` ran the whole
// check and reported the invariant (exit status 12) where the native binary simulates three behaviours
// and finds nothing (0). The native binary and TLC end with 1 for an option they do not know.
test('the WebAssembly command refuses the options it does not have', async () => {
  const { spawnSync } = await import('node:child_process');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'everystate-wasm-options-'));
  fs.writeFileSync(path.join(dir, 'Inv.tla'), '---- MODULE Inv ----\nEXTENDS Naturals\nVARIABLE x\nInit == x = 0\nNext == x\' = (x + 1) % 50\nSmall == x < 40\n====\n');
  fs.writeFileSync(path.join(dir, 'Inv.cfg'), 'INIT Init\nNEXT Next\nINVARIANT Small\n');
  fs.writeFileSync(path.join(dir, 'Other.cfg'), 'INIT Init\nNEXT Next\n');
  fs.writeFileSync(path.join(dir, 't.jsonl'), '{"state":{"x":0}}\n{"state":{"x":1}}\n');
  const cli = path.resolve(import.meta.dirname, '../wasm/cli.mjs');
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: 'utf8' });
  try {
    for (const args of [['-simulate', 'num=3', '-depth', '5', 'Inv.tla'], ['Inv.tla', '-workers', '4'], ['-bogus', 'Inv.tla'], ['conform', '-deadlock', '-trace', 't.jsonl', 'Inv.tla']]) {
      const r = run(...args);
      const option = args.find(a => a.startsWith('-'))!;
      assert.deepEqual([r.status, r.stdout], [1, ''], args.join(' '));
      assert.ok(r.stderr.includes(`does not have the option ${option};`), r.stderr);
    }
    // the options it has, and -json, which is what it prints anyway
    const plain = run('Inv.tla').stdout;
    assert.deepEqual([JSON.parse(plain).status, JSON.parse(plain).generated], ['invariant', 41]);
    assert.equal(run('-json', 'Inv.tla').stdout, plain);
    assert.equal(run('Inv.tla', '-json', '-deadlock').stdout, plain);
    assert.equal(JSON.parse(run('-config', 'Other.cfg', 'Inv.tla').stdout).status, 'ok');
    const conforms = run('conform', '-json', '-config', 'Other.cfg', '-hidden', '1', '-stutter', '-trace', 't.jsonl', 'Inv.tla');
    assert.equal(JSON.parse(conforms.stdout).status, 'conforms');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// The wrapper said "Stack overflow ... Re-run with a larger stack" for every trap and for every RangeError.
// A trap is the module giving up (an allocation that fails ends in `unreachable`), and a larger stack
// does not help. (Seen with `Init == x = [i \\in 1..145000000 |-> i]`, one allocation of 2.3 GB.)
test('a trap is reported as a trap, and only a stack overflow as a stack overflow', () => {
  const input = { root: 'DieHard', modules: { DieHard: DIEHARD }, config: 'SPECIFICATION Spec\nINVARIANT TypeOK' };
  const Real = WebAssembly.Instance;
  const failing = (error: () => Error) => {
    (WebAssembly as any).Instance = function (module: WebAssembly.Module, imports: WebAssembly.Imports) {
      const inst = new Real(module, imports);
      const stop = () => { throw error(); };
      return { exports: { ...inst.exports, es_check: stop, es_conform: stop } };
    };
  };
  try {
    failing(() => new WebAssembly.RuntimeError('unreachable'));
    const { result } = check(input);
    assert.deepEqual([result.status, result.generated], ['error', 0]);
    assert.match(result.message!, /WebAssembly trap \(unreachable\): it ran out of memory, or this is an internal error/);
    assert.doesNotMatch(result.message!, /stack/i);
    assert.match(conform({ ...input, trace: [] }).message!, /WebAssembly trap \(unreachable\)/);
    // an error that is neither is not the wrapper's to explain
    failing(() => new RangeError('Start offset -2132279288 is outside the bounds of the buffer'));
    assert.throws(() => check(input), /outside the bounds/);
    failing(() => new RangeError('Maximum call stack size exceeded'));
    assert.match(check(input).result.message!, /^Stack overflow/);
    // an address outside the memory is the module's own stack running out (the real thing: checkAsync, below)
    failing(() => new WebAssembly.RuntimeError('memory access out of bounds'));
    assert.match(check(input).result.message!, /^Stack overflow .* the 64 MiB stack of the WebAssembly module ran out\.$/);
  } finally {
    WebAssembly.Instance = Real;
  }
  // the real thing: 100000 nested applications on the stack of the main thread
  const deep = `---- MODULE Deep ----\nEXTENDS Naturals\nVARIABLE x\nRECURSIVE Sum(_)\nSum(n) == IF n = 0 THEN 0 ELSE n + Sum(n - 1)\nInit == x = Sum(100000)\nNext == x' = x\n====`;
  assert.match(check({ root: 'Deep', modules: { Deep: deep }, config: 'INIT Init\nNEXT Next' }).result.message!, /^Stack overflow/);
});

// An address in the upper half of the 4 GiB a module can have arrives in JavaScript as a negative
// number. Here the memory of every instance is grown past 2 GiB before the engine allocates in it
// (the pages are not touched), so that the module sources, the printed lines and the result are up there.
test('addresses above 2 GiB: the module sources, Print and the result', t => {
  const printing = `---- MODULE P ----\nEXTENDS Naturals, TLC\nVARIABLE x\nInit == x = 0\nNext == PrintT(<<"at", x>>) /\\ x' = (x + 1) % 3\n====`;
  const input = { root: 'P', modules: { P: printing }, config: 'INIT Init\nNEXT Next' };
  const lines: string[] = [], high: string[] = [];
  const low = check({ ...input, print: l => lines.push(l) });
  const algorithm = '---- MODULE A ----\nEXTENDS Naturals\n(* --algorithm a\nvariable n = 0;\nbegin\n  l: n := n + 1;\nend algorithm; *)\n====\n';
  const translated = translatePlusCal(algorithm);
  const observed = { root: 'P', modules: { P: printing }, config: 'INIT Init\nNEXT Next', trace: [{ state: { x: 0 } }, { state: { x: 1 } }] };
  const conforms = conform(observed);
  const Real = WebAssembly.Instance;
  let grown = true, top = 0;
  (WebAssembly as any).Instance = function (module: WebAssembly.Module, imports: WebAssembly.Imports) {
    const inst = new Real(module, imports), memory = inst.exports.memory as WebAssembly.Memory;
    try { memory.grow(33000 - memory.buffer.byteLength / 65536); } catch { grown = false; }
    const alloc = inst.exports.es_alloc as (n: number) => number;
    return { exports: { ...inst.exports, es_alloc: (n: number) => { const p = alloc(n); top = Math.max(top, p >>> 0); return p; } } };
  };
  try {
    const out = check({ ...input, print: l => high.push(l) });
    if (!grown) return t.skip('the memory of an instance cannot be grown to 2 GiB here');
    assert.ok(top > 2 ** 31, `the highest address handed out was ${top}`);
    assert.deepEqual(out, low);
    assert.deepEqual([out.result.status, out.result.generated, out.result.distinct], ['ok', 4, 3]);
    assert.deepEqual(high, lines);
    assert.equal(high.length, 3);
    assert.deepEqual(translatePlusCal(algorithm), translated);
    assert.ok(translated.output);
    assert.deepEqual(conform(observed), conforms);
    assert.equal(conforms.status, 'conforms');
  } finally {
    WebAssembly.Instance = Real;
  }
});

// A process that lives long (a server, a Worker) calls check() any number of times. The engine frees
// neither its syntax trees nor its string table, so the wrapper gives every call an instance of its own.
test('repeated checks keep no memory: every call has a new instance, of the same size', () => {
  const input = { root: 'DieHard', modules: { DieHard: DIEHARD }, config: 'SPECIFICATION Spec\nINVARIANT TypeOK' };
  // the instances check() makes, seen through the constructor (only the latest is held on to)
  const Real = WebAssembly.Instance;
  let made = 0, last: WebAssembly.Instance | null = null;
  (WebAssembly as any).Instance = function (module: WebAssembly.Module, imports: WebAssembly.Imports) {
    made++;
    return (last = new Real(module, imports));
  };
  const size = () => (last!.exports.memory as WebAssembly.Memory).buffer.byteLength;
  try {
    check(input);
    assert.equal(made, 1);
    const first = size(), sizes = new Set<number>();
    let warm = 0;
    for (let i = 1; i <= 250; i++) {
      const { result } = check(input);
      assert.deepEqual([result.status, result.generated, result.distinct], ['ok', 97, 16]);
      sizes.add(size());
      if (i === 50) warm = process.memoryUsage().rss;
    }
    assert.equal(made, 251);
    // an instance used again would have grown by what the checks before left behind
    assert.deepEqual([...sizes], [first]);
    // 200 instances kept alive would be over 300 MB (each has touched more than 1.5 MB of its 65 MB)
    last = null;
    const grown = (process.memoryUsage().rss - warm) / 2 ** 20;
    assert.ok(grown < 64, `resident memory grew by ${grown.toFixed(1)} MB over 200 checks`);
  } finally {
    WebAssembly.Instance = Real;
  }
});

// Strings are ordered by when they were first seen, and CHOOSE takes the first element: a string
// table left by an earlier check would change the verdict of this one. TLC (one process per check):
// First has 3 states generated and 2 distinct; Second violates NotA in its initial state x = "a".
test('a check does not depend on the checks before it', () => {
  const first = `---- MODULE First ----\nVARIABLE x\nInit == x = "b"\nNext == x' = IF x = "b" THEN "a" ELSE x\n====`;
  const second = `---- MODULE Second ----\nVARIABLE x\nInit == x = CHOOSE s \\in {"a", "b"} : TRUE\nNext == x' = x\nNotA == x # "a"\n====`;
  const a = check({ root: 'First', modules: { First: first }, config: 'INIT Init\nNEXT Next' });
  assert.deepEqual([a.result.status, a.result.generated, a.result.distinct], ['ok', 3, 2]);
  const b = check({ root: 'Second', modules: { Second: second }, config: 'INIT Init\nNEXT Next\nINVARIANT NotA' });
  assert.deepEqual([b.result.status, b.result.name, b.result.trace?.map(t => t.state)], ['invariant-init', 'NotA', [['"a"']]]);
});

test('checkAsync gives the result of check, on a large stack, with the module given to init()', async () => {
  const input = { root: 'DieHard', modules: { DieHard: DIEHARD }, config: 'SPECIFICATION Spec\nINVARIANTS TypeOK NotSolved' };
  assert.deepEqual(await checkAsync(input), check(input));
  // 3000 nested applications: more than the stack of the main thread holds (and than TLC's default Java stack)
  const deep = `---- MODULE Deep ----\nEXTENDS Naturals\nVARIABLE x\nRECURSIVE Sum(_)\nSum(n) == IF n = 0 THEN 0 ELSE n + Sum(n - 1)\nInit == x = Sum(3000)\nNext == x' = x\n====`;
  const d = await checkAsync({ root: 'Deep', modules: { Deep: deep }, config: 'INIT Init\nNEXT Next' });
  assert.deepEqual([d.result.status, d.result.distinct], ['ok', 1]);
  // 200000 nested parentheses: the JavaScript stack of the worker holds them and the 64 MiB stack inside
  // the module does not. (TLC: "This was a Java StackOverflowError", exit status 255.)
  const nested = `---- MODULE N ----\nVARIABLE x\nInit == x = ${'('.repeat(200000)}0${')'.repeat(200000)}\nNext == x' = x\n====`;
  const n = await checkAsync({ root: 'N', modules: { N: nested }, config: 'INIT Init\nNEXT Next' });
  assert.deepEqual([n.result.status, n.result.exit ?? 255], ['error', 255]);
  assert.match(n.result.message!, /^Stack overflow .* the 64 MiB stack of the WebAssembly module ran out\.$/);
  // A copy of the wrapper without the .wasm file next to it: the module comes from init(), and the
  // worker thread of checkAsync is handed it (a worker that compiled its own would look for the file).
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), url = await import('node:url');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'everystate-wasm-init-'));
  try {
    fs.copyFileSync(path.resolve(import.meta.dirname, '../wasm/everystate.mjs'), path.join(dir, 'everystate.mjs'));
    const copy = await import(url.pathToFileURL(path.join(dir, 'everystate.mjs')).href);
    await assert.rejects(copy.checkAsync(input));
    await copy.init(fs.readFileSync(path.resolve(import.meta.dirname, '../wasm/everystate.wasm')));
    assert.deepEqual(await copy.checkAsync(input), check(input));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// Issue 154: `graph` returns what `-dump projected:VAR` writes (worked out by hand).
const wasmGraph = WebAssembly.Module.exports(await init()).some(e => e.name === 'es_check_graph');
test('graph: the state graph merged on a variable', { skip: wasmGraph ? false : 'wasm/everystate.wasm was built before the graph option (sh wasm/build.sh)' }, async () => {
  const rows = `---- MODULE Rows ----
VARIABLE lifecycle
Init == lifecycle = <<"Draft", "Draft">>
Activate(i) == lifecycle[i] = "Draft" /\\ lifecycle' = [lifecycle EXCEPT ![i] = "Active"]
Retire(i) == lifecycle[i] = "Active" /\\ lifecycle' = [lifecycle EXCEPT ![i] = "Retired"]
Restart == lifecycle = <<"Retired", "Retired">> /\\ lifecycle' = <<"Draft", "Draft">>
Next == (\\E i \\in {1, 2} : Activate(i) \\/ Retire(i)) \\/ Restart
====`;
  const input = { root: 'Rows', modules: { Rows: rows }, config: 'INIT Init\nNEXT Next' };
  const r = check({ ...input, graph: 'lifecycle' });
  assert.deepEqual([r.result.status, r.result.distinct], ['ok', 9]);
  assert.deepEqual(r.graph, {
    variable: 'lifecycle',
    initial: ['"Draft"'],
    edges: [
      { from: '"Active"', to: '"Retired"', actions: ['Retire'] },
      { from: '"Draft"', to: '"Active"', actions: ['Activate'] },
      { from: '"Retired"', to: '"Draft"', actions: ['Restart'] },
    ],
  });
  assert.deepEqual(await checkAsync({ ...input, graph: 'lifecycle' }), r);
  assert.equal(check(input).graph, undefined);
  assert.throws(() => check({ ...input, graph: 'state' }), (e: any) => e instanceof TlaError && e.kind === 'config' && e.message === 'graph: the specification has no variable state (its variables are lifecycle).');
  assert.throws(() => check({ ...input, graph: 'lifecycle', simulate: true }), TypeError);
});
